"use client";

import { useEffect } from "react";
import {
  useWatch,
  type Control,
  type FieldPath,
  type UseFormGetValues,
  type UseFormSetValue,
} from "react-hook-form";

import type { InsurancePolicyRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatMoney } from "@/shared/lib/format";
import {
  CERTIFICATE_TARGET_AUTO,
  CERTIFICATE_TARGET_NEW,
  type InsuranceCertificateFormValues,
} from "@/shared/schemas";
import { EditDateField, EditFieldRow, EditSelectField, EditTextField } from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { FormControl, FormField, FormItem } from "@/shared/ui/components/form";

import {
  certificateLineKindLabel,
  certificateTargetText,
  coverageLabel,
  isTrackedCoverageKind,
  lineNeedsWindow,
  scheduleSuggestionLabel,
  type CertificateTarget,
} from "../../lib/certificate";
import { certificateLimitLabel, type CertificateLine } from "../../model/certificate";
import { FormCheckboxField } from "../form-checkbox-field";

type Values = InsuranceCertificateFormValues;

const COVERS_UNITS_OPTIONS = [
  { value: "trucks", label: "Trucks" },
  { value: "trailers", label: "Trailers" },
  { value: "both", label: "Trucks and trailers" },
];
const digitsOnly = (raw: string) => raw.replace(/\D/g, "");
const moneyChars = (raw: string) => raw.replace(/[^\d.,]/g, "");

const TARGET_TONE: Partial<Record<CertificateTarget["type"], string>> = {
  ambiguous: "text-accent-orange",
  duplicate: "text-accent-red",
  missing: "text-accent-red",
};

/**
 * One coverage line of the certificate: the "Add this coverage" tick, what
 * was printed, the editable terms (insurer + NAIC, policy number, dates,
 * limits, deductible), which coverage it writes to (Rooler's match shown,
 * another one or a new coverage pickable), for auto liability the schedule
 * the checked boxes suggest and which units it covers, and — when the line
 * leaves a coverage `listed` with an unconfirmed newly-acquired window — the
 * days and the required tick.
 */
export function CertificateLineCard({
  index,
  line,
  control,
  setValue,
  getValues,
  target,
  coverages,
  disabled,
}: {
  index: number;
  /** The line as read — what was printed, the insurer letter, the checked boxes. */
  line: CertificateLine;
  control: Control<Values>;
  setValue: UseFormSetValue<Values>;
  getValues: UseFormGetValues<Values>;
  target: CertificateTarget;
  /** `null` when the coverages can't be read (no `claim:read`). */
  coverages: readonly InsurancePolicyRead[] | null;
  disabled: boolean;
}) {
  const name = (field: string) => `lines.${index}.${field}` as FieldPath<Values>;
  const include = useWatch({ control, name: `lines.${index}.include` });
  const useSchedule = useWatch({ control, name: `lines.${index}.use_schedule` });
  const suggestion = useWatch({ control, name: `lines.${index}.schedule_suggestion` });
  const needsWindow = useWatch({ control, name: `lines.${index}.needs_window` });
  const limits = useWatch({ control, name: `lines.${index}.limits` });
  const targetValue = useWatch({ control, name: `lines.${index}.target` });

  const tracked = isTrackedCoverageKind(line.kind);
  const kindLabel = certificateLineKindLabel(line);

  // The window tick follows the coverage the line writes to and the schedule
  // it sets: shown (and required) only while the line keeps a coverage
  // `listed` whose window no person has confirmed.
  const windowNeeded = lineNeedsWindow(
    { include, use_schedule: useSchedule, schedule_suggestion: suggestion },
    target,
  );
  const targetDays =
    target.type === "existing" && target.coverage.newly_acquired_days !== undefined
      ? String(target.coverage.newly_acquired_days)
      : "";
  useEffect(() => {
    if (windowNeeded === needsWindow) return;
    setValue(`lines.${index}.needs_window`, windowNeeded);
    if (windowNeeded && getValues(`lines.${index}.newly_acquired_days`) === "" && targetDays) {
      setValue(`lines.${index}.newly_acquired_days`, targetDays);
    }
  }, [windowNeeded, needsWindow, index, setValue, getValues, targetDays]);

  const ofKind = (coverages ?? []).filter((coverage) => coverage.kind === line.kind);
  // The automatic option names its match only while it is the one picked.
  const automaticLabel =
    targetValue !== CERTIFICATE_TARGET_AUTO
      ? "Rooler's match"
      : target.type === "existing" && target.reason !== "chosen"
        ? `Rooler's match — ${coverageLabel(target.coverage)}`
        : target.type === "new"
          ? "Rooler's match — new coverage"
          : "Rooler's match";
  const targetOptions = [
    { value: CERTIFICATE_TARGET_AUTO, label: automaticLabel },
    ...ofKind.map((coverage) => ({ value: coverage.uuid, label: coverageLabel(coverage) })),
    { value: CERTIFICATE_TARGET_NEW, label: "New coverage" },
  ];

  const printed = [line.name, line.insurer_letter ? `insurer ${line.insurer_letter}` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-3 rounded-xl border border-line bg-surface p-4",
        !include && "bg-surface-secondary",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <FormField
          control={control}
          name={name("include")}
          render={({ field }) => (
            <FormItem className="flex min-w-0 flex-col">
              <label
                className={cn(
                  "flex items-start gap-2.5",
                  tracked && !disabled ? "cursor-pointer" : "cursor-default",
                )}
              >
                <FormControl>
                  <Checkbox
                    checked={field.value === true}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    disabled={disabled || !tracked}
                    className="mt-0.5"
                    aria-label={`Add this coverage: ${kindLabel}`}
                  />
                </FormControl>
                <span className="flex min-w-0 flex-col">
                  <span className="text-base/6 font-semibold text-label">{kindLabel}</span>
                  {printed ? (
                    <span className="text-sm/5 font-medium text-label-tertiary">
                      Printed: {printed}
                    </span>
                  ) : null}
                </span>
              </label>
            </FormItem>
          )}
        />
        <span className="text-sm/5 font-medium text-label-secondary">
          {tracked
            ? include
              ? "Add this coverage"
              : "Not added"
            : "Rooler doesn't track this kind"}
        </span>
      </div>

      {include ? (
        <>
          <EditFieldRow className="flex-col sm:flex-row">
            <EditTextField
              control={control}
              name={name("insurer_name")}
              label="Insurer"
              disabled={disabled}
            />
            <EditTextField
              control={control}
              name={name("naic_number")}
              label="NAIC #"
              inputMode="numeric"
              sanitize={digitsOnly}
              disabled={disabled}
            />
          </EditFieldRow>
          <EditFieldRow className="flex-col sm:flex-row">
            <EditTextField
              control={control}
              name={name("policy_number")}
              label="Policy number"
              disabled={disabled}
            />
            <EditSelectField
              control={control}
              name={name("target")}
              label="Writes to"
              options={targetOptions}
              disabled={disabled || coverages === null}
            />
          </EditFieldRow>
          <p className={cn("text-sm/5 font-medium text-label-secondary", TARGET_TONE[target.type])}>
            {certificateTargetText(target, line.kind)}
          </p>
          <EditFieldRow className="flex-col sm:flex-row">
            <EditDateField
              control={control}
              name={name("effective_from")}
              label="Effective"
              disabled={disabled}
            />
            <EditDateField
              control={control}
              name={name("effective_to")}
              label="Expires"
              disabled={disabled}
            />
          </EditFieldRow>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {limits.map((limit, limitIndex) => (
              <EditTextField
                key={limit.key}
                control={control}
                name={name(`limits.${limitIndex}.value`)}
                label={certificateLimitLabel(limit.key)}
                inputMode="decimal"
                sanitize={moneyChars}
                disabled={disabled}
              />
            ))}
            <EditTextField
              control={control}
              name={name("deductible")}
              label="Deductible"
              inputMode="decimal"
              sanitize={moneyChars}
              disabled={disabled}
            />
          </div>

          {line.kind === "auto_liability" ? (
            <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
              <p className="text-sm/5 font-semibold text-label">Which units it covers</p>
              {suggestion ? (
                <FormCheckboxField
                  control={control}
                  name={name("use_schedule")}
                  label={`Use this: ${scheduleSuggestionLabel(line.covered_autos, suggestion)}`}
                  hint="From the boxes checked on the certificate. Leave it off to keep the coverage's schedule as it is."
                  disabled={disabled}
                />
              ) : (
                <p className="text-sm/5 font-medium text-label-tertiary">
                  {line.covered_autos && line.covered_autos.length > 0
                    ? `Checked on the certificate: ${line.covered_autos.join(", ").toLowerCase()} — no schedule to suggest.`
                    : "No covered-autos box was read."}
                </p>
              )}
              <EditFieldRow className="flex-col sm:flex-row">
                <EditSelectField
                  control={control}
                  name={name("covers_units")}
                  label="Covers"
                  options={COVERS_UNITS_OPTIONS}
                  disabled={disabled}
                />
                <div className="hidden min-w-0 flex-1 sm:block" />
              </EditFieldRow>
            </div>
          ) : null}

          {needsWindow ? (
            <div className="flex flex-col gap-2 rounded-xl border border-accent-orange p-3">
              <p className="text-sm/5 font-medium text-label-secondary">
                This coverage keeps a list of units, and no one has confirmed how long a newly
                bought unit is covered before it must be reported. The certificate doesn&apos;t say
                — check the policy.
              </p>
              <EditFieldRow className="flex-col sm:flex-row">
                <EditTextField
                  control={control}
                  name={name("newly_acquired_days")}
                  label="Newly-acquired window (days)"
                  inputMode="numeric"
                  sanitize={digitsOnly}
                  required
                  disabled={disabled}
                />
                <div className="hidden min-w-0 flex-1 sm:block" />
              </EditFieldRow>
              <FormCheckboxField
                control={control}
                name={name("newly_acquired_confirmed")}
                label="The newly-acquired window matches the policy"
                disabled={disabled}
              />
            </div>
          ) : null}
        </>
      ) : (
        <p className="text-sm/5 font-medium text-label-tertiary">
          {[
            line.insurer_name,
            line.policy_number,
            line.effective_from || line.effective_to
              ? `${formatDate(line.effective_from)} → ${formatDate(line.effective_to)}`
              : null,
            ...Object.entries(line.limits ?? {})
              .filter(([, value]) => value)
              .map(([key, value]) => `${certificateLimitLabel(key)} ${formatMoney(value)}`),
          ]
            .filter(Boolean)
            .join(" · ") || "Nothing else was read on this line."}
        </p>
      )}
    </div>
  );
}
