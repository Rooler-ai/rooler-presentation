"use client";

import { Controller, useFormContext } from "react-hook-form";

import { SegmentedControl } from "@/shared/ui";
import { Switch } from "@/shared/ui/components/switch";
import { SettingRow, SettingsNumberInput } from "@/shared/ui/settings-page";

import {
  POINTS_PER_VIOLATION_POINT_RANGE,
  TRUCK_DEFECT_OPTIONS,
  type HiringScoresValues,
} from "../../model/hiring-scores";
import { ScoreNote } from "./score-card";
import { useFieldWarning } from "./warnings-context";

type Values = HiringScoresValues;

const PSP_FADE = "psp_fade_after_first_year";
const TRUCK_DEFECTS = "inspection_truck_defects";
const POINTS = "inspection_points_per_violation_point";

const PSP_FADE_LABEL = "Fade the PSP report after the first year";
const TRUCK_DEFECTS_LABEL = "Truck defects found at inspections count";
const POINTS_LABEL = "Points off per violation point";

/**
 * The driver safety score tunables (guide 14): PSP fade, truck defects and points
 * per violation point. Changing any of them recomputes the company's driver safety
 * scores on Save (the card's re-score note).
 */
export const SafetyScoreRules = () => {
  const { control } = useFormContext<Values>();
  const pspFadeWarning = useFieldWarning(PSP_FADE);
  const truckDefectsWarning = useFieldWarning(TRUCK_DEFECTS);
  const pointsWarning = useFieldWarning(POINTS);
  const pointsId = "hiring-scores-inspection-points-per-violation-point";

  return (
    <>
      <Controller
        control={control}
        name={PSP_FADE}
        render={({ field, fieldState }) => (
          <SettingRow
            label={PSP_FADE_LABEL}
            description="The first year counts from the driver’s hire date. From the second year the PSP report counts 0% and its weight moves to roadside inspections (for example 25% becomes 30%). When off, the PSP report keeps its weight while it is up to 3 years old."
            error={fieldState.error?.message}
            warning={pspFadeWarning}
            control={
              <Switch
                ref={field.ref}
                size="lg"
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                aria-label={PSP_FADE_LABEL}
              />
            }
          />
        )}
      />
      <Controller
        control={control}
        name={TRUCK_DEFECTS}
        render={({ field, fieldState }) => (
          <SettingRow
            label={TRUCK_DEFECTS_LABEL}
            error={fieldState.error?.message}
            warning={truckDefectsWarning}
            control={
              <SegmentedControl
                value={field.value}
                onValueChange={field.onChange}
                options={TRUCK_DEFECT_OPTIONS}
                ariaLabel={TRUCK_DEFECTS_LABEL}
              />
            }
          >
            <ScoreNote>
              Only defects a pre-trip check should catch, like lights and tires. Unsafe driving,
              hours of service, driver fitness and drug and alcohol violations always count fully.
            </ScoreNote>
          </SettingRow>
        )}
      />
      <Controller
        control={control}
        name={POINTS}
        render={({ field, fieldState }) => (
          <SettingRow
            label={POINTS_LABEL}
            htmlFor={pointsId}
            description={`Inspection score = 100 − this × points per inspection. From ${POINTS_PER_VIOLATION_POINT_RANGE.min} to ${POINTS_PER_VIOLATION_POINT_RANGE.max}.`}
            error={fieldState.error?.message}
            warning={pointsWarning}
            control={
              <SettingsNumberInput
                id={pointsId}
                name={field.name}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                invalid={Boolean(fieldState.error)}
              />
            }
          >
            <ScoreNote>
              Points follow FMCSA’s method: severity, plus 2 if out of service, times 3 in the last
              6 months, 2 for 6 to 12 months and 1 for 12 to 24 months. Clean inspections lower the
              average. Violations removed through DataQs don’t count. Example: one no-logbook
              violation (severity 5) 4 months ago is 5 × 3 = 15 points. Over 3 inspections weighted
              3 + 2 + 1 = 6, that is 2.5 points per inspection, so the inspection score is 100 − 4 ×
              2.5 = 90.
            </ScoreNote>
            <ScoreNote>
              If a source has no data yet, like a new hire with no driving history, its weight is
              shared across the others and the score lists the sources it used. A roadside ticket
              that also shows on the MVR as a conviction counts once, under inspections.
            </ScoreNote>
          </SettingRow>
        )}
      />
    </>
  );
};
