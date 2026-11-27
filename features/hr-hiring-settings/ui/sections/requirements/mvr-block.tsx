"use client";

import { Controller, useFormContext, useWatch } from "react-hook-form";

import type { HiringPipelineSettingsFormValues } from "@/shared/schemas";
import { SegmentedControl, type SegmentedControlOption } from "@/shared/ui";

import { MVR_LIMIT_YEARS_WARN_ABOVE } from "../../../model/constants";
import { SCREENING_AGENCY_SECTION_ID } from "../../../model/screening-agencies";
import type { MvrCountBasis, MvrLimitKey } from "../../../model/types";
import { useFieldWarning } from "../../page-context";
import { FormFieldset, SettingRow, SettingsSection } from "@/shared/ui/settings-page";
import { buildMvrBlockedSummary } from "./mvr-blocked-summary";
import { useScreeningAgencyControls } from "./screening-agency-controls";
import {
  AiNotesField,
  FederalLockedRow,
  RuleNumberInput,
  useFieldError,
} from "./requirement-fields";

type Values = HiringPipelineSettingsFormValues;

const COUNT_BASIS_OPTIONS: readonly SegmentedControlOption<MvrCountBasis>[] = [
  { value: "violation_date", label: "Violation date" },
  { value: "conviction_date", label: "Conviction date" },
  { value: "most_recent", label: "Whichever is more recent" },
];

const LIMIT_ROWS: readonly { key: MvrLimitKey; label: string; description: string }[] = [
  {
    key: "major",
    label: "Major violations",
    description: "DUI, refusing a test, leaving the scene, a felony using a vehicle.",
  },
  {
    key: "suspensions",
    label: "Suspensions or revocations",
    description: "Any suspension, revocation or cancellation of the license.",
  },
  {
    key: "serious",
    label: "Serious violations",
    description:
      "Speeding 15 mph or more over, reckless driving, following too closely, texting or a hand-held phone.",
  },
  {
    key: "moving",
    label: "Other moving violations",
    description: "Everything else that moves, like speeding under 15 mph over or running a light.",
  },
  {
    key: "accidents",
    label: "At-fault accidents",
    description:
      "Accidents the state record shows as at fault or with a citation. Not every state reports this.",
  },
];

/** One limit group: "Block if > | 0" in "years: | 3"; a warning past 7 years. */
const LimitRow = ({
  limitKey,
  label,
  description,
}: {
  limitKey: MvrLimitKey;
  label: string;
  description: string;
}) => {
  const { control } = useFormContext<Values>();
  const years = useWatch({ control, name: `rules.limits.${limitKey}.years` });
  const errors = [
    useFieldError(`rules.limits.${limitKey}`),
    useFieldError(`rules.limits.${limitKey}.max`),
    useFieldError(`rules.limits.${limitKey}.years`),
  ].filter(Boolean);
  const warnings = [
    useFieldWarning(`rules.limits.${limitKey}`),
    useFieldWarning(`rules.limits.${limitKey}.max`),
    useFieldWarning(`rules.limits.${limitKey}.years`),
  ].filter(Boolean);
  const longWindow = Number.isFinite(years) && years > MVR_LIMIT_YEARS_WARN_ABOVE;
  return (
    <SettingRow
      label={label}
      description={description}
      error={errors.length ? errors.join(" ") : undefined}
      // The live long-window line below says the same as the saved warning.
      warning={!longWindow && warnings.length ? warnings.join(" ") : undefined}
      control={
        <>
          <RuleNumberInput
            name={`rules.limits.${limitKey}.max`}
            prefix="Block if >"
            ariaLabel={`${label}: block if more than`}
          />
          <span className="text-sm leading-5 font-medium text-label-tertiary">in</span>
          <RuleNumberInput
            name={`rules.limits.${limitKey}.years`}
            prefix="years:"
            ariaLabel={`${label}: in the last years`}
          />
        </>
      }
    >
      {longWindow && !errors.length ? (
        <p className="text-xs leading-[18px] text-accent-orange">
          More than {MVR_LIMIT_YEARS_WARN_ABOVE} years — most state records don’t go back that far,
          so older items may never show up.
        </p>
      ) : null}
    </SettingRow>
  );
};

/** The live grey box — what blocks the MVR check with the values on screen. */
const MvrBlockedSummaryBox = () => {
  const { control } = useFormContext<Values>();
  const [maxAgeDays, countBasis, limits] = useWatch({
    control,
    name: ["rules.mvr_max_age_days", "rules.mvr_count_basis", "rules.limits"],
  });
  const summary = buildMvrBlockedSummary({
    mvr_max_age_days: maxAgeDays,
    mvr_count_basis: countBasis,
    limits,
  });
  return (
    <div
      aria-live="polite"
      className="flex flex-col gap-2 rounded-xl border border-line bg-surface-secondary px-3 py-2"
    >
      <p className="text-base leading-6 font-medium text-label">
        The MVR check is blocked if any of these are true
      </p>
      <ul className="flex list-disc flex-col gap-0.5 ps-5 text-sm leading-5 font-medium text-label">
        {summary.lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="text-sm leading-5 font-medium text-label-secondary">{summary.note}</p>
    </div>
  );
};

/**
 * MVR (Figma 5772:94681): the agency, count basis, the five limits, the federal
 * rule, the live summary. The agency saves on its own, so only the rule rows sit
 * in the `FormFieldset` (the section is not inside the page's shared one).
 */
export const MvrBlock = () => {
  const { control } = useFormContext<Values>();
  const agency = useScreeningAgencyControls("driving_records");
  return (
    <>
      <SettingsSection
        id={SCREENING_AGENCY_SECTION_ID.driving_records}
        title="MVR"
        action={agency.addAction}
      >
        {agency.row}
        <FormFieldset>
          <Controller
            control={control}
            name="rules.mvr_count_basis"
            render={({ field, fieldState }) => (
              <SettingRow
                label="Count each violation by"
                description="Which date puts a violation inside the look-back window."
                error={fieldState.error?.message}
                control={
                  <SegmentedControl<MvrCountBasis>
                    ariaLabel="Count each violation by"
                    value={field.value}
                    onValueChange={field.onChange}
                    options={COUNT_BASIS_OPTIONS}
                  />
                }
              />
            )}
          />
          {LIMIT_ROWS.map((row) => (
            <LimitRow
              key={row.key}
              limitKey={row.key}
              label={row.label}
              description={row.description}
            />
          ))}
          <FederalLockedRow
            label="Block disqualifying offenses"
            description="Offenses that disqualify a driver under 49 CFR 391.15. Always on."
          >
            <MvrBlockedSummaryBox />
            <AiNotesField
              noteKey="mvr"
              placeholder="For example: treat a single speeding ticket under 10 mph as minor."
            />
          </FederalLockedRow>
        </FormFieldset>
      </SettingsSection>
      {agency.dialog}
    </>
  );
};
