import { z } from "zod";

/**
 * Administration › Safety › Scoring › Hiring and safety — one position type's
 * hiring score and driver safety score settings (`/scores/settings`
 * `position_types.<type>`, docs/guides/hr/11-settings-pipeline.md "Scores", the
 * tunables in 14). Mirrors `HiringScores` with every key filled in; the
 * score-settings feature maps it to and from the API. No transforms: input type =
 * output type.
 *
 * A number field left empty holds `NaN` (the settings number input's "empty"),
 * which `z.number` rejects with the field's message.
 */

/** A 0–100 percentage / points value. */
const pct = () =>
  z
    .number({ error: "Enter a whole number." })
    .int("Enter a whole number.")
    .min(0, "Enter 0 or more.")
    .max(100, "Enter 100 or less.");

const sumOf = (values: Record<string, number>) =>
  Object.values(values).reduce((total, value) => total + (Number.isFinite(value) ? value : 0), 0);

export const hiringScoresFormSchema = z
  .object({
    hiring_weights: z.object({ mvr: pct(), psp: pct() }),
    hiring_pass_mark: pct(),
    safety_weights: z.object({
      driving: pct(),
      inspections: pct(),
      mvr: pct(),
      psp: pct(),
    }),
    deductions: z.object({
      major: pct(),
      suspension: pct(),
      serious: pct(),
      moving: pct(),
      non_moving: pct(),
      accident_at_fault: pct(),
      accident_not_at_fault: pct(),
      psp_crash: pct(),
      psp_oos_inspection: pct(),
      psp_inspection_violation: pct(),
    }),
    /** Driver safety score tunables (guide 14); messages = the backend's 422s. */
    psp_fade_after_first_year: z.boolean({ error: "Turn it on or off (true or false)." }),
    inspection_truck_defects: z.enum(["none", "half", "full"], {
      error: "Pick none, half or full.",
    }),
    inspection_points_per_violation_point: z
      .number({ error: "Enter 0 to 25 points." })
      .int("Enter 0 to 25 points.")
      .min(0, "Enter 0 to 25 points.")
      .max(25, "Enter 0 to 25 points."),
  })
  .superRefine((scores, ctx) => {
    const hiring = sumOf(scores.hiring_weights);
    if (hiring !== 100) {
      ctx.addIssue({
        code: "custom",
        path: ["hiring_weights"],
        message: `The weights must add up to 100 (${hiring} now).`,
      });
    }
    const safety = sumOf(scores.safety_weights);
    if (safety !== 100) {
      ctx.addIssue({
        code: "custom",
        path: ["safety_weights"],
        message: `The weights must add up to 100 (${safety} now).`,
      });
    }
  });

export type HiringScoresFormValues = z.infer<typeof hiringScoresFormSchema>;
