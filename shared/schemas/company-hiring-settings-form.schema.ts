import { z } from "zod";

import type {
  CompanyHiringSettingsAiCallNotInterested,
  CompanyHiringSettingsAiCallVoicemail,
} from "@/shared/api/generated/models";

/**
 * Administration › HR settings › Hiring pipeline — the company's hiring rules
 * card (`GET/PUT /hr/hiring/settings/company`): the same for every position
 * type. Ranges are the backend's (`app/hr/hiring/services/company_settings.py`).
 * A number left empty holds `NaN` (the settings number input's "empty"), which
 * `z.number` rejects with the field's message.
 */

const days = (min: number, max: number) =>
  z
    .number({ error: `Enter a whole number of days from ${min} to ${max}.` })
    .int(`Enter a whole number of days from ${min} to ${max}.`)
    .min(min, `Enter ${min} or more.`)
    .max(max, `Enter ${max} or less.`);

export const COMPANY_HIRING_SETTINGS_BOUNDS = {
  quiet_days: { min: 3, max: 365 },
  archive_warning_days: { min: 1, max: 30 },
  hired_visible_days: { min: 0, max: 365 },
  check_valid_days: { min: 1, max: 365 },
  application_valid_days: { min: 1, max: 365 },
  /** Per archive reason; `null` = never resurfaces. */
  resurface_days: { min: 7, max: 3650 },
} as const;

const b = COMPANY_HIRING_SETTINGS_BOUNDS;

export const companyHiringSettingsFormSchema = z
  .object({
    quiet_days: days(b.quiet_days.min, b.quiet_days.max),
    archive_warning_days: days(b.archive_warning_days.min, b.archive_warning_days.max),
    hired_visible_days: days(b.hired_visible_days.min, b.hired_visible_days.max),
    check_valid_days: days(b.check_valid_days.min, b.check_valid_days.max),
    application_valid_days: days(b.application_valid_days.min, b.application_valid_days.max),
    /** Archive reason → days until "Eligible again" (`null` = never). Duplicate and Do not rehire aren't in it. */
    resurface_days: z.record(
      z.string(),
      days(b.resurface_days.min, b.resurface_days.max).nullable(),
    ),
  })
  .refine(
    (values) =>
      !Number.isFinite(values.quiet_days) ||
      !Number.isFinite(values.archive_warning_days) ||
      values.archive_warning_days < values.quiet_days,
    {
      path: ["archive_warning_days"],
      message: "The warning must come before the archive: make it shorter than the quiet period.",
    },
  );

export type CompanyHiringSettingsFormValues = z.infer<typeof companyHiringSettingsFormSchema>;

// ── AI calls (the same endpoint, its own card) ──────────────────────────────────

/** Ranges of the `ai_call_*` settings (backend `CompanyHiringSettings` field docs). */
export const AI_CALL_SETTINGS_BOUNDS = {
  ai_call_max_attempts: { min: 1, max: 6 },
  /** Each gap between two tries. */
  ai_call_retry_gaps_hours: { min: 1, max: 72 },
  ai_call_min_gap_hours: { min: 1, max: 168 },
  /** Per trigger item; `null` = never. */
  ai_call_triggers: { min: 0, max: 336 },
} as const;

const whole = (unit: string, min: number, max: number) =>
  z
    .number({ error: `Enter a whole number of ${unit} from ${min} to ${max}.` })
    .int(`Enter a whole number of ${unit} from ${min} to ${max}.`)
    .min(min, `Enter ${min} or more.`)
    .max(max, `Enter ${max} or less.`);

/** `"4, 22"` → `[4, 22]`; `null` when any entry is not a whole number (or there is none). */
export const parseHoursList = (text: string): number[] | null => {
  const parts = text
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part !== "");
  if (parts.length === 0 || parts.some((part) => !/^\d+$/.test(part))) return null;
  return parts.map(Number);
};

const ai = AI_CALL_SETTINGS_BOUNDS;
const gapBounds = ai.ai_call_retry_gaps_hours;

export const AI_CALL_NOT_INTERESTED = [
  "flag",
  "archive",
] as const satisfies readonly CompanyHiringSettingsAiCallNotInterested[];
export const AI_CALL_VOICEMAIL = [
  "last_try",
  "every_try",
  "hang_up",
] as const satisfies readonly CompanyHiringSettingsAiCallVoicemail[];

export const aiCallSettingsFormSchema = z.object({
  ai_call_max_attempts: whole("tries", ai.ai_call_max_attempts.min, ai.ai_call_max_attempts.max),
  /** Kept as the text the user typed ("4, 22"); parsed with `parseHoursList` on save. */
  ai_call_retry_gaps_hours: z.string().superRefine((text, ctx) => {
    const hours = parseHoursList(text);
    if (!hours || hours.some((h) => h < gapBounds.min || h > gapBounds.max)) {
      ctx.addIssue({
        code: "custom",
        message: `Enter hours from ${gapBounds.min} to ${gapBounds.max}, separated by commas (e.g. 4, 22).`,
      });
    }
  }),
  ai_call_not_interested: z.enum(AI_CALL_NOT_INTERESTED),
  ai_call_good_fit_moves_stage: z.boolean(),
  ai_call_voicemail: z.enum(AI_CALL_VOICEMAIL),
  /** Item → hours after it started waiting (`null` = never called for it). */
  ai_call_triggers: z.record(
    z.string(),
    whole("hours", ai.ai_call_triggers.min, ai.ai_call_triggers.max).nullable(),
  ),
  ai_call_min_gap_hours: whole("hours", ai.ai_call_min_gap_hours.min, ai.ai_call_min_gap_hours.max),
});

export type AiCallSettingsFormValues = z.infer<typeof aiCallSettingsFormSchema>;
