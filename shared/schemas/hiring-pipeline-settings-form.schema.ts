import { z } from "zod";

/**
 * Administration › HR settings › Hiring pipeline — the one form of the page
 * (docs/guides/hr/11-settings-pipeline.md, rules: 06; ranges from the backend's
 * `hiring_rules.py`). Mirrors `PipelineSettingsRead` minus the read-only parts
 * (the scores moved to `/scores/settings`: `hiring-scores-form.schema.ts`); the
 * feature's `settingsToFormValues` / `formValuesToSave` map it to and from the
 * API. No transforms: input type = output type.
 *
 * A number field left empty holds `NaN` (the settings number input's "empty"),
 * which `z.number` rejects with the field's message.
 */

export const HIRING_CONSENT_EMAIL_MESSAGE_MAX = 300;
export const HIRING_AI_NOTE_MAX = 2000;

const int = (min: number, max: number | null, what = "a whole number") => {
  const base = z
    .number({ error: `Enter ${what}.` })
    .int(`Enter ${what}.`)
    .min(min, `Enter ${min} or more.`);
  return max === null ? base : base.max(max, `Enter ${max} or less.`);
};

const stepChildSchema = z.object({
  key: z.string(),
  on: z.boolean(),
});

/**
 * One top-level step. `order` is informative — the save sends the array's
 * position (index + 1), so reordering = moving the item in the field array.
 */
export const hiringPipelineStepSchema = z.object({
  key: z.string(),
  on: z.boolean(),
  order: z.number(),
  children: z.array(stepChildSchema),
});

const limitSchema = z.object({
  max: int(0, null),
  years: int(1, 10),
});

const aiNote = z.string().max(HIRING_AI_NOTE_MAX, `Keep it to ${HIRING_AI_NOTE_MAX} characters.`);

export const hiringPipelineRulesSchema = z.object({
  required_cdl_class: z.enum(["A", "B", "C"]).nullable(),
  cdl_min_years: int(0, 50),
  mvr_max_age_days: int(1, 30),
  mvr_count_basis: z.enum(["violation_date", "conviction_date", "most_recent"]),
  limits: z.object({
    major: limitSchema,
    suspensions: limitSchema,
    serious: limitSchema,
    moving: limitSchema,
    accidents: limitSchema,
  }),
  disq_locked: z.literal(true),
  psp_max_crashes_5y: int(0, null),
  psp_max_driver_oos_pct: z
    .number({ error: "Enter a number." })
    .min(0, "Enter 0 or more.")
    .max(100, "Enter 100 or less."),
  ch_block_locked: z.literal(true),
  bg_lookback_years: int(1, 10),
  bg_after_offer: z.boolean(),
  ai_notes: z.object({
    cdl_review: aiNote,
    mvr: aiNote,
    psp: aiNote,
    clearinghouse: aiNote,
    background: aiNote,
  }),
  documents_expiring_soon_days: int(1, 180),
});

export const hiringPipelineInsuranceSchema = z.object({
  level: z.enum(["required", "optional", "off"]),
  complete_when: z.enum(["sent", "approved"]),
  trigger: z.enum(["cdl_review", "mvr_received", "screening_passed"]),
  auto_send: z.boolean(),
  attach_mvr: z.boolean(),
});

/**
 * How long a card may stay in each open stage before it counts as over
 * (`stage_time_limits`, read from the latest version): whole days 1–365, or
 * `null` = no limit. Hired has none. The keys are the backend's open stages.
 */
const stageLimit = z
  .number({ error: "Pick a whole number of days from 1 to 365, or none." })
  .int("Pick a whole number of days from 1 to 365, or none.")
  .min(1, "Pick a whole number of days from 1 to 365, or none.")
  .max(365, "Pick a whole number of days from 1 to 365, or none.")
  .nullable();

export const hiringStageTimeLimitsSchema = z.object({
  lead: stageLimit,
  applicant: stageLimit,
  screening: stageLimit,
  offer: stageLimit,
  onboarding: stageLimit,
});

export const hiringPipelineSettingsFormSchema = z.object({
  flags: z.object({
    sequential: z.boolean(),
    auto_advance: z.boolean(),
    ai_can_act: z.boolean(),
  }),
  steps: z.array(hiringPipelineStepSchema),
  rules: hiringPipelineRulesSchema,
  insurance: hiringPipelineInsuranceSchema,
  /** `""` = no custom message (saved as `null`). */
  consent_email_message: z
    .string()
    .max(
      HIRING_CONSENT_EMAIL_MESSAGE_MAX,
      `Keep it to ${HIRING_CONSENT_EMAIL_MESSAGE_MAX} characters.`,
    ),
  stage_time_limits: hiringStageTimeLimitsSchema,
});

export type HiringPipelineSettingsFormValues = z.infer<typeof hiringPipelineSettingsFormSchema>;
export type HiringPipelineStepValues = z.infer<typeof hiringPipelineStepSchema>;
export type HiringPipelineRulesValues = z.infer<typeof hiringPipelineRulesSchema>;
export type HiringStageTimeLimitsValues = z.infer<typeof hiringStageTimeLimitsSchema>;
export type HiringPipelineInsuranceValues = z.infer<typeof hiringPipelineInsuranceSchema>;
