"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { FormProvider, useFieldArray, useForm, useWatch, type Resolver } from "react-hook-form";

import type { LessonRead, RulesRead } from "@/shared/api/generated/models";
import { useUrlParam } from "@/shared/hooks";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { trainingRulesFormSchema, type TrainingRulesFormValues } from "@/shared/schemas";
import {
  HoverPrefetchLink,
  ScopedLink,
  showApiErrorToast,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconArrowNarrowLeft, IconPlus, IconXClose } from "@/shared/ui/icons";
import { SettingsFormLock, SettingsSaveBar, SettingsSection } from "@/shared/ui/settings-page";

import { useTrainingLessons } from "../hooks/use-training-lessons";
import { useSaveTrainingRules, useTrainingRules } from "../hooks/use-training-rules";
import { lessonHref } from "../model/lessons";
import {
  formValuesToRulesWrite,
  newRuleFormValues,
  parseRuleError,
  rulesHaveChanges,
  rulesToFormValues,
} from "../model/rules";
import { RuleCard } from "./rule-card";

/** `?lesson=<uuid>` narrows the list to one lesson's rules (the lesson page and the catalog link here). */
const LESSON_PARAM = "lesson";

/**
 * The training rules (`GET/PUT /settings/safety/training-rules`): an ordered
 * list, saved whole — a rule taken off the list is removed. Rows read as a
 * line each and open to edit; each shows the API's `problem` when it can't
 * fire. A save refused with "Rule 3: …" marks that row and toasts the
 * backend's message. Read-only without `training:manage`.
 */
export function RulesEditor({ canManage }: { canManage: boolean }) {
  const rules = useTrainingRules();
  const lessons = useTrainingLessons(null);

  if (rules.isPending || lessons.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-busy>
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-16 rounded-2xl" />
      </div>
    );
  }
  if (rules.isError || !rules.data || lessons.isError || !lessons.data) {
    return (
      <CompactErrorFallback
        message="Couldn't load the training rules."
        onRetry={() => {
          void rules.refetch();
          void lessons.refetch();
        }}
      />
    );
  }
  return <RulesForm read={rules.data} lessons={lessons.data} canManage={canManage} />;
}

function RulesForm({
  read,
  lessons,
  canManage,
}: {
  read: RulesRead;
  lessons: readonly LessonRead[];
  canManage: boolean;
}) {
  const formId = useId();
  const save = useSaveTrainingRules();
  const [lessonParam, setLessonParam] = useUrlParam(LESSON_PARAM, { method: "replace" });
  const form = useForm<TrainingRulesFormValues>({
    resolver: zodResolver(trainingRulesFormSchema) as unknown as Resolver<TrainingRulesFormValues>,
    defaultValues: rulesToFormValues(read.rules),
    mode: "onTouched",
  });
  const { isDirty } = form.formState;
  const rows = useFieldArray({ control: form.control, name: "rules" });
  const watched = useWatch({ control: form.control, name: "rules" });
  // A new rule still blank ("Add rule" alone) is nothing the server could
  // take, so the save card offers Discard but holds Save until it is filled in.
  const [loadedRead, setLoadedRead] = useState(read);
  const hasChanges = useMemo(
    () => rulesHaveChanges(watched, loadedRead.rules),
    [watched, loadedRead.rules],
  );
  const [rowError, setRowError] = useState<{ index: number; message: string } | null>(null);
  // Rows open for editing, by field id; a new rule opens, the rest start closed.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());

  const loaded = useRef(read);
  useEffect(() => {
    if (read === loaded.current || isDirty) return;
    loaded.current = read;
    setLoadedRead(read);
    form.reset(rulesToFormValues(read.rules));
  }, [read, isDirty, form]);

  // `problem` / `starter` come from the last read, by rule uuid (a new row has neither).
  const byUuid = useMemo(() => new Map(read.rules.map((r) => [r.uuid, r])), [read.rules]);
  const filterLesson = lessonParam ? lessons.find((l) => l.uuid === lessonParam) : undefined;

  const locked = !canManage || save.isPending;

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const onSubmit = form.handleSubmit(
    async (values) => {
      setRowError(null);
      try {
        const saved = await save.mutateAsync(formValuesToRulesWrite(values));
        loaded.current = saved;
        setLoadedRead(saved);
        form.reset(rulesToFormValues(saved.rules));
        showSuccessToast("Training rules saved.");
      } catch (error) {
        const status = httpStatusOf(error);
        if (status === 422 || status === 409) {
          const message = getApiErrorMessage(error, "Couldn't save the training rules.");
          const parsed = parseRuleError(message);
          if (parsed && parsed.index < values.rules.length) {
            setRowError(parsed);
            const id = rows.fields[parsed.index]?.id;
            if (id) setExpanded((prev) => new Set(prev).add(id));
          }
          showErrorToast(message);
          return;
        }
        showApiErrorToast(error, "Couldn't save the training rules.");
      }
    },
    (invalid) => {
      // Open every row with a problem: a closed row can't show its field.
      const ids = rows.fields.filter((_, index) => invalid.rules?.[index]).map((f) => f.id);
      if (ids.length > 0) setExpanded((prev) => new Set([...prev, ...ids]));
      showErrorToast("Fix the highlighted fields before saving.");
    },
  );

  // A rule just added goes first, right under the header where the person is
  // looking, and opens for editing; its field id exists only after the render,
  // so the effect below picks it up. The order is the list's own (the PUT
  // keeps it) and carries no meaning for the triggers.
  const expandFirst = useRef(false);
  const addRule = () => {
    const rule = newRuleFormValues();
    if (filterLesson) rule.lessonUuid = filterLesson.uuid;
    expandFirst.current = true;
    rows.prepend(rule, { shouldFocus: false });
    setRowError(null);
  };
  useEffect(() => {
    if (!expandFirst.current) return;
    expandFirst.current = false;
    const first = rows.fields[0];
    if (first) setExpanded((prev) => new Set(prev).add(first.id));
  }, [rows.fields]);

  const repeat = read.repeat_window_days ?? 90;
  const visible = rows.fields
    .map((field, index) => ({ field, index }))
    .filter(({ index }) => !filterLesson || watched[index]?.lessonUuid === filterLesson.uuid);

  return (
    <SettingsFormLock locked={locked}>
      <FormProvider {...form}>
        <form id={formId} onSubmit={onSubmit} noValidate className="flex flex-col gap-3 pb-20">
          <SettingsSection
            id="training-rules"
            title="Rules"
            description={
              <>
                A rule assigns its lesson when its trigger happens, from the moment it is switched
                on. To switch one on, its lesson needs material and the rule needs a coach.{" "}
                {repeat > 0
                  ? `A driver who passed the same lesson in the last ${repeat} days gets a coach call instead.`
                  : "A repeat lesson is never turned into a coach call."}{" "}
                <ScopedLink
                  href="/company-settings/safety-events"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  Change this in Safety events
                </ScopedLink>
              </>
            }
            action={
              canManage ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 gap-1.5 px-3"
                  disabled={locked}
                  onClick={addRule}
                >
                  <IconPlus className="size-4" />
                  Add rule
                </Button>
              ) : null
            }
            notice={
              filterLesson ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-label">
                  <span>
                    Rules for <span className="font-medium">{filterLesson.title}</span>
                  </span>
                  {/* The way back to where this filter was opened from. */}
                  <HoverPrefetchLink
                    href={lessonHref(filterLesson.uuid)}
                    className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                  >
                    <IconArrowNarrowLeft className="size-4" aria-hidden />
                    Back to the lesson
                  </HoverPrefetchLink>
                  <button
                    type="button"
                    onClick={() => setLessonParam(null)}
                    className="ml-auto inline-flex cursor-pointer items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Show all rules
                    <IconXClose className="size-4" aria-hidden />
                  </button>
                </div>
              ) : null
            }
          >
            {visible.length === 0 ? (
              <p className="py-6 text-center text-sm text-label-secondary">
                {filterLesson ? "No rule assigns this lesson yet." : "No rules yet."}
              </p>
            ) : (
              <ol className="flex flex-col gap-2 p-2">
                {visible.map(({ field, index }) => {
                  const fromRead = field.uuid ? byUuid.get(field.uuid) : undefined;
                  return (
                    <RuleCard
                      key={field.id}
                      index={index}
                      count={rows.fields.length}
                      options={read.options}
                      lessons={lessons}
                      locked={locked}
                      starter={fromRead?.starter ?? false}
                      problem={fromRead?.problem ?? null}
                      serverError={rowError?.index === index ? rowError.message : null}
                      expanded={expanded.has(field.id)}
                      onToggle={() => toggle(field.id)}
                      onMove={(delta) => {
                        rows.move(index, index + delta);
                        setRowError(null);
                      }}
                      onRemove={() => {
                        rows.remove(index);
                        setRowError(null);
                      }}
                    />
                  );
                })}
              </ol>
            )}
          </SettingsSection>
        </form>
        {canManage ? (
          <SettingsSaveBar
            floating
            formId={formId}
            isDirty={isDirty}
            saveDisabled={!hasChanges}
            dirtyLabel={hasChanges ? "Unsaved changes" : "New rule: pick its lesson, then save"}
            isSaving={save.isPending}
            onDiscard={() => {
              form.reset();
              form.clearErrors();
              setRowError(null);
            }}
          />
        ) : null}
      </FormProvider>
    </SettingsFormLock>
  );
}
