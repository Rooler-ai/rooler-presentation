"use client";

import { useId } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import type { LessonRead, RuleOptions } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import type { TrainingRulesFormValues, TrainingRuleTrigger } from "@/shared/schemas";
import { useSingleCompanyId } from "@/shared/tenancy";
import { HoverPrefetchLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";
import { EntitySelect } from "@/shared/ui/entity-select";
import {
  IconAlertTriangle,
  IconArrowNarrowUp,
  IconChevronDown,
  IconTrash01,
} from "@/shared/ui/icons";
import { SettingsNumberInput } from "@/shared/ui/settings-page";

import { lessonHref } from "../model/lessons";
import {
  defaultMatchFor,
  ruleDeliveryLabel,
  ruleMatchSummary,
  ruleTriggerLabel,
} from "../model/rules";
import { RuleMatchEditor } from "./rule-match-editor";

const DEFAULT_COACH = "Company's coaching owner";

/**
 * One training rule as a row: the on switch, then one line that reads as the
 * rule does — "Inspection violation · Speeding Related, Speeding 2 +2 →
 * Speeding" over "In the driver app · 14 days · Company's coaching owner" —
 * and a chevron. Open, it shows the fields. `problem` (from the last read)
 * says why the rule can't fire, with the lesson a click away; `serverError`
 * is the save's "Rule n: …" refusal for this row.
 */
export function RuleCard({
  index,
  count,
  options,
  lessons,
  locked,
  starter,
  problem,
  serverError,
  expanded,
  onToggle,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  options: RuleOptions;
  lessons: readonly LessonRead[];
  locked: boolean;
  starter: boolean;
  problem: string | null;
  serverError: string | null;
  expanded: boolean;
  onToggle: () => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}) {
  const baseId = useId();
  const companyUuid = useSingleCompanyId();
  const form = useFormContext<TrainingRulesFormValues>();
  const path = `rules.${index}` as const;
  const rule = useWatch({ control: form.control, name: path });
  const errors = form.formState.errors.rules?.[index];
  const lesson = lessons.find((item) => item.uuid === rule.lessonUuid);
  const needsAttention = Boolean(serverError) || Boolean(errors);

  return (
    <li
      className={cn(
        "flex flex-col rounded-2xl border border-line bg-surface",
        serverError && "border-accent-red",
      )}
    >
      <div className="flex items-center gap-3 px-3 py-2.5">
        <Controller
          control={form.control}
          name={`${path}.active`}
          render={({ field }) => (
            <Switch
              id={`${baseId}-active`}
              aria-label={field.value ? "Rule is on" : "Rule is off"}
              checked={field.value}
              onCheckedChange={field.onChange}
              disabled={locked}
            />
          )}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-controls={`${baseId}-fields`}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-sm font-medium text-label">
              {ruleTriggerLabel(rule.trigger, options)}
              <span className="text-label-tertiary"> · </span>
              <span className="font-normal text-label-secondary">
                {ruleMatchSummary(rule.trigger, rule.match, options)}
              </span>
              <span className="text-label-tertiary"> → </span>
              {lesson ? (
                lesson.title
              ) : (
                <span
                  className={cn(
                    "font-normal",
                    needsAttention ? "text-accent-red" : "text-label-tertiary",
                  )}
                >
                  Pick the lesson
                </span>
              )}
            </span>
            <span className="truncate text-xs text-label-secondary">
              {ruleDeliveryLabel(rule.delivery, options)} · {rule.dueDays}{" "}
              {rule.dueDays === 1 ? "day" : "days"} · {rule.ownerName ?? DEFAULT_COACH}
            </span>
          </span>
          {starter ? (
            <span className="shrink-0 rounded-md bg-surface-secondary px-1.5 py-0.5 text-xs text-label-secondary">
              Starter
            </span>
          ) : null}
          <IconChevronDown
            className={cn(
              "size-5 shrink-0 text-label-tertiary transition-transform",
              expanded && "rotate-180",
            )}
            aria-hidden
          />
        </button>
      </div>

      {problem ? (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line px-3 py-2 text-sm text-accent-orange">
          <IconAlertTriangle className="size-4 shrink-0" aria-hidden />
          <span className="font-medium">{problem}</span>
          {lesson ? (
            <HoverPrefetchLink
              href={lessonHref(lesson.uuid)}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Open the lesson
            </HoverPrefetchLink>
          ) : null}
        </p>
      ) : null}
      {serverError ? (
        <p role="alert" className="border-t border-line px-3 py-2 text-sm text-accent-red">
          {serverError}
        </p>
      ) : null}

      {expanded ? (
        <div id={`${baseId}-fields`} className="flex flex-col gap-4 border-t border-line p-3">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="When" htmlFor={`${baseId}-trigger`}>
              <Controller
                control={form.control}
                name={`${path}.trigger`}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(next) => {
                      const nextTrigger = next as TrainingRuleTrigger;
                      field.onChange(nextTrigger);
                      form.setValue(`${path}.match`, defaultMatchFor(nextTrigger), {
                        shouldDirty: true,
                      });
                    }}
                    disabled={locked}
                  >
                    <SelectTrigger id={`${baseId}-trigger`} className="h-9 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(options.triggers).map(([key, label]) => (
                        <SelectItem key={key} value={key}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            <Field label="Lesson" htmlFor={`${baseId}-lesson`} error={errors?.lessonUuid?.message}>
              <Controller
                control={form.control}
                name={`${path}.lessonUuid`}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={locked}>
                    <SelectTrigger
                      id={`${baseId}-lesson`}
                      className="h-9 w-full"
                      aria-invalid={Boolean(errors?.lessonUuid)}
                    >
                      <SelectValue placeholder="Pick the lesson" />
                    </SelectTrigger>
                    <SelectContent>
                      {lessons.map((item) => (
                        <SelectItem key={item.uuid} value={item.uuid}>
                          {item.title}
                          {!item.active
                            ? " · turned off"
                            : !item.has_material
                              ? " · no material yet"
                              : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-label-secondary">Matches</span>
            <RuleMatchEditor
              index={index}
              trigger={rule.trigger}
              options={options}
              locked={locked}
            />
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Delivery" htmlFor={`${baseId}-delivery`}>
              <Controller
                control={form.control}
                name={`${path}.delivery`}
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange} disabled={locked}>
                    <SelectTrigger id={`${baseId}-delivery`} className="h-9 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(options.deliveries).map(([key, label]) => (
                        <SelectItem key={key} value={key}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>
            <Field label="Due in" htmlFor={`${baseId}-due`} error={errors?.dueDays?.message}>
              <Controller
                control={form.control}
                name={`${path}.dueDays`}
                render={({ field, fieldState }) => (
                  <SettingsNumberInput
                    id={`${baseId}-due`}
                    ref={field.ref}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    suffix="days"
                    invalid={Boolean(fieldState.error)}
                    disabled={locked}
                    className="self-start"
                  />
                )}
              />
            </Field>
            <Field label="Coach" htmlFor={`${baseId}-owner`}>
              <Controller
                control={form.control}
                name={`${path}.ownerUuid`}
                render={({ field }) => (
                  <EntitySelect
                    entityType="user"
                    triggerId={`${baseId}-owner`}
                    // The coach must be a member of this company (the backend 422s otherwise).
                    params={companyUuid ? { companyUuid } : undefined}
                    value={field.value}
                    selectedLabel={rule.ownerName}
                    onChange={(next) => {
                      field.onChange(next ?? null);
                      form.setValue(`${path}.ownerName`, null);
                    }}
                    allowNone
                    placeholder={DEFAULT_COACH}
                    disabled={locked}
                    className="w-full"
                  />
                )}
              />
            </Field>
          </div>

          {!locked ? (
            <div className="flex items-center gap-1 border-t border-line pt-3">
              <Button
                type="button"
                variant="ghost"
                className="h-8 gap-1.5 px-2 text-label-secondary"
                disabled={index === 0}
                onClick={() => onMove(-1)}
              >
                <IconArrowNarrowUp className="size-4" aria-hidden />
                Move up
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-8 gap-1.5 px-2 text-label-secondary"
                disabled={index === count - 1}
                onClick={() => onMove(1)}
              >
                <IconArrowNarrowUp className="size-4 rotate-180" aria-hidden />
                Move down
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="ml-auto h-8 gap-1.5 px-2 text-accent-red hover:text-accent-red"
                onClick={onRemove}
              >
                <IconTrash01 className="size-4" aria-hidden />
                Remove rule
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={htmlFor} className="text-xs font-medium text-label-secondary">
        {label}
      </label>
      {children}
      {error ? <p className="text-xs text-accent-red">{error}</p> : null}
    </div>
  );
}
