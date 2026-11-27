"use client";

import type { ReactNode } from "react";
import { useFormContext, useFormState, useWatch } from "react-hook-form";

import { IconRefreshCw } from "@/shared/ui/icons";
import { FormFieldset, SettingsSection, SettingsSectionNotice } from "@/shared/ui/settings-page";

import {
  HIRING_WEIGHT_ROWS,
  SAFETY_WEIGHT_ROWS,
  safetyScoreChanged,
  type HiringScoresValues,
} from "../../model/hiring-scores";
import { SafetyScoreRules } from "./safety-score-rules";
import { ScoreCard, ScoreNote } from "./score-card";
import { PercentRow, WeightsTotalRow } from "./weight-fields";

type Values = HiringScoresValues;

/**
 * Shown while a setting that re-scores every driver (safety weights, PSP fade,
 * truck defects, points per violation point) differs from the loaded one.
 */
const RescoreNote = () => {
  const { control } = useFormContext<Values>();
  const current = useWatch({ control });
  const { defaultValues } = useFormState({ control });
  if (!safetyScoreChanged(current, defaultValues)) return null;
  return (
    <p className="px-3 py-2.5 text-xs leading-[18px] text-accent-orange">
      Saving these changes recalculates the safety score of every driver. It can take a few minutes.
    </p>
  );
};

const SafetyScoreCard = () => (
  <ScoreCard
    title="Driver safety score"
    audience="Active drivers"
    audienceClassName="text-accent-green"
    description="Tracks drivers you already employ: how they drive in your trucks and how their roadside inspections with you go. Weights here are for a driver’s first year."
  >
    {SAFETY_WEIGHT_ROWS.map((row) => (
      <PercentRow key={row.key} name={`safety_weights.${row.key}`} label={row.label} />
    ))}
    <WeightsTotalRow name="safety_weights" />
    <SafetyScoreRules />
    <RescoreNote />
  </ScoreCard>
);

const HiringScoreCard = () => (
  <ScoreCard
    title="Hiring score"
    audience="New candidates"
    audienceClassName="text-primary"
    description="Given only after every blocker passes. Clearinghouse and background check are pass or fail, not scored."
  >
    {HIRING_WEIGHT_ROWS.map((row) => (
      <PercentRow key={row.key} name={`hiring_weights.${row.key}`} label={row.label} />
    ))}
    <WeightsTotalRow name="hiring_weights" />
    <PercentRow
      name="hiring_pass_mark"
      label="Pass mark"
      description="Below this, the check needs your review"
    >
      <ScoreNote>Shown on each screening check with the points it lost and why.</ScoreNote>
    </PercentRow>
  </ScoreCard>
);

/**
 * Hiring and safety scores — the driver safety score weights (guide 14) and the
 * hiring score weights + pass mark (guide 06), Figma 5772:93601, for one position
 * type. `deductions` is in the form but not in the design — not shown here.
 * `action` is the position type switch.
 */
export function ScoresSection({ action }: { action?: ReactNode }) {
  // The fieldset (read-only without company_config:update) holds the cards only,
  // so the position type switch in the header stays usable for readers.
  return (
    <SettingsSection
      id="hiring-scores"
      title="Hiring and safety scores"
      description="Two separate scores: one to decide on new candidates, one to track drivers you already employ. Set per position type: a driver's safety score uses the weights of the position they were hired for."
      action={action}
      notice={
        <SettingsSectionNotice icon={<IconRefreshCw aria-hidden />}>
          A change to the safety weights or the three rules under them recalculates your
          company&apos;s driver safety scores in the background. Hiring cases already in progress
          keep the settings they started with.
        </SettingsSectionNotice>
      }
      bodyClassName="grid items-start gap-2 divide-y-0 overflow-visible border-0 bg-transparent p-2 pt-0 md:grid-cols-2"
    >
      <FormFieldset className="contents divide-y-0">
        <SafetyScoreCard />
        <HiringScoreCard />
      </FormFieldset>
    </SettingsSection>
  );
}
