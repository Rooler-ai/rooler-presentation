"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useId, useRef, useState } from "react";
import { FormProvider, useForm, type Resolver } from "react-hook-form";

import type { LessonRead } from "@/shared/api/generated/models";
import { useBreadcrumbLabel } from "@/shared/hooks";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import {
  TRAINING_LESSON_DEFAULT_PASS_MARK,
  trainingLessonFormSchema,
  type TrainingLessonFormValues,
} from "@/shared/schemas";
import { DetailPageHeader, showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsFormLock, SettingsSaveBar } from "@/shared/ui/settings-page";

import { useTrainingSettingsAccess } from "../../hooks/use-training-access";
import { useTrainingLesson, useUpdateTrainingLesson } from "../../hooks/use-training-lessons";
import { formValuesToLessonUpdate, lessonToFormValues } from "../../model/lessons";
import { LessonReadinessBadge } from "../lesson-readiness-badge";
import { LessonDriverPreview } from "./lesson-driver-preview";
import { LessonMaterialCard } from "./lesson-material-card";
import { LessonRulesCard } from "./lesson-rules-card";
import { LessonSettingsRail } from "./lesson-settings-rail";

type Values = TrainingLessonFormValues;

const BLANK: Values = {
  title: "",
  description: "",
  topicKeys: [],
  passMark: TRAINING_LESSON_DEFAULT_PASS_MARK,
  minutes: null,
  active: true,
  variants: [],
};

/**
 * A lesson's own page (`/company-settings/training/lessons/{uuid}`, `GET` +
 * `PATCH /settings/safety/training-lessons/{uuid}`): the material drivers get
 * — one language version at a time — in the main column, the lesson's
 * settings, the driver's view of it and its rules in the rail, Discard / Save
 * changes on the card that slides up from the bottom once something changed.
 * Save sends only what changed; `variants` goes whole whenever a
 * version changed, because the backend replaces them all. Read-only without
 * `training:manage`.
 */
export function TrainingLessonPage({
  lessonUuid,
  backHref,
}: {
  lessonUuid: string;
  /** The back arrow: the Training page. */
  backHref: string;
}) {
  const formId = useId();
  const { canManage } = useTrainingSettingsAccess();
  const query = useTrainingLesson(lessonUuid);
  const save = useUpdateTrainingLesson();
  const form = useForm<Values>({
    resolver: zodResolver(trainingLessonFormSchema) as unknown as Resolver<Values>,
    defaultValues: BLANK,
    mode: "onTouched",
  });
  const { isDirty, errors } = form.formState;
  // The language version on screen; `null` = the first one there is.
  const [language, setLanguage] = useState<string | null>(null);

  // Seed once per lesson, and again on a refetch only while the form is clean.
  const loaded = useRef<LessonRead | null>(null);
  const [seededUuid, setSeededUuid] = useState<string | null>(null);
  const lesson = query.data && query.data.uuid === lessonUuid ? query.data : null;
  useEffect(() => {
    if (!lesson || lesson === loaded.current) return;
    if (loaded.current?.uuid === lesson.uuid && isDirty) return;
    loaded.current = lesson;
    form.reset(lessonToFormValues(lesson));
    setSeededUuid(lesson.uuid);
  }, [lesson, isDirty, form]);

  useBreadcrumbLabel(lessonUuid, lesson?.title ?? null);

  // A reload or a closed tab with unsaved material asks first.
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const locked = !canManage || save.isPending;

  const onSubmit = form.handleSubmit(
    async (values) => {
      const read = loaded.current;
      if (!read) return;
      const body = formValuesToLessonUpdate(values, read);
      if (Object.keys(body).length === 0) {
        form.reset(values);
        return;
      }
      try {
        const saved = await save.mutateAsync({ lessonUuid: read.uuid, body });
        loaded.current = saved;
        form.reset(lessonToFormValues(saved));
        showSuccessToast(`${saved.title} saved.`);
      } catch (error) {
        const status = httpStatusOf(error);
        if (status === 409) {
          form.setError(
            "title",
            { type: "server", message: getApiErrorMessage(error, "That title is taken.") },
            { shouldFocus: true },
          );
          return;
        }
        if (status === 422) {
          // "Question 2 needs 2 to 8 answers to pick from." / "Upload the file to this lesson first …"
          form.setError("root.server", {
            type: "server",
            message: getApiErrorMessage(error, "Check the lesson and try again."),
          });
          return;
        }
        showApiErrorToast(error, "Couldn't save the lesson.");
      }
    },
    (invalid) => {
      // The version with the problem comes on screen: the others are hidden behind their tabs.
      const variants = form.getValues("variants");
      const index = variants.findIndex((_, i) => invalid.variants?.[i]);
      if (index >= 0) setLanguage(variants[index]!.language);
      showErrorToast("Fix the highlighted fields before saving.");
    },
  );

  return (
    <div className="flex min-h-full flex-col">
      <DetailPageHeader
        title={lesson?.title ?? "Lesson"}
        backHref={backHref}
        statusSlot={lesson ? <LessonReadinessBadge lesson={lesson} wide /> : undefined}
      >
        {lesson?.starter ? (
          <span className="rounded-md bg-surface-secondary px-2 py-1 text-xs font-medium text-label-secondary">
            Starter lesson
          </span>
        ) : null}
      </DetailPageHeader>

      {query.isError ? (
        <div className="p-4">
          <CompactErrorFallback
            message="Couldn't load the lesson."
            onRetry={() => void query.refetch()}
          />
        </div>
      ) : !lesson || seededUuid !== lesson.uuid ? (
        <div className="flex flex-1 flex-col gap-1 bg-surface-secondary pt-1 xl:flex-row" aria-busy>
          <Skeleton className="h-[480px] flex-1 rounded-none bg-surface" />
          <Skeleton className="h-[480px] w-full rounded-none bg-surface xl:w-[412px]" />
        </div>
      ) : (
        <SettingsFormLock locked={locked}>
          <FormProvider {...form}>
            <form
              id={formId}
              onSubmit={onSubmit}
              noValidate
              className="flex flex-1 flex-col gap-1 bg-surface-secondary pt-1 xl:flex-row"
            >
              {/* Panels separated by the 4px secondary-background gutters, each
                  painting its own surface — the record pages' frame. */}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {errors.root?.server?.message ? (
                  <p role="alert" className="bg-surface px-4 py-3 text-sm text-accent-red">
                    {errors.root.server.message}
                  </p>
                ) : null}
                <LessonMaterialCard
                  lesson={lesson}
                  locked={locked}
                  language={language}
                  onLanguageChange={setLanguage}
                />
              </div>
              <aside className="flex w-full shrink-0 flex-col gap-1 xl:w-[412px]">
                {/* Who assigns the lesson first: it answers "is this live?" before the settings do. */}
                <LessonRulesCard lesson={lesson} />
                <LessonSettingsRail lesson={lesson} locked={locked} formId={formId} />
                <LessonDriverPreview language={language} />
              </aside>
            </form>
            {canManage ? (
              <SettingsSaveBar
                floating
                formId={formId}
                isDirty={isDirty}
                isSaving={save.isPending}
                onDiscard={() => {
                  form.reset();
                  form.clearErrors();
                }}
              />
            ) : null}
          </FormProvider>
        </SettingsFormLock>
      )}
    </div>
  );
}
