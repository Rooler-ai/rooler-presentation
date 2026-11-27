import { z } from "zod";

/** `court_reminder_days` / `plead_by_reminder_days`: each day 1–120 (the backend drops anything else). */
export const CITATION_REMINDER_DAY_MAX = 120;
/** At most this many reminder days per list (`CitationSettingsUpdate` `max_length=6`). */
export const CITATION_REMINDER_DAYS_MAX_COUNT = 6;
/** Speeding is serious at 15 mph over (49 CFR 383.51 Table 2): the line can only be lower. */
export const CITATION_SERIOUS_SPEED_MAX_MPH = 15;
/** At most this many closed days (`CitationSettingsUpdate.closed_days` `max_length=60`). */
export const CITATION_CLOSED_DAYS_MAX_COUNT = 60;

/** A whole number within the backend's `ge` / `le` bounds, with one message for every way it fails. */
const wholeNumber = (min: number, max: number) => {
  const message = `Enter a whole number from ${min} to ${max}.`;
  return z.number({ error: message }).int(message).min(min, message).max(max, message);
};

const reminderDaysSchema = z
  .array(wholeNumber(1, CITATION_REMINDER_DAY_MAX))
  .min(1, `Add at least one reminder day between 1 and ${CITATION_REMINDER_DAY_MAX}.`)
  .max(
    CITATION_REMINDER_DAYS_MAX_COUNT,
    `Keep at most ${CITATION_REMINDER_DAYS_MAX_COUNT} reminder days.`,
  );

/**
 * Administration › Safety › Tickets (`GET/PUT /settings/safety/citations`,
 * handoff safety 14 §1 "Settings"). Bounds mirror `CitationSettingsUpdate`.
 * `defaultOwnerUserUuid` is a user uuid or `null` (no default owner: the
 * safety role gets the cards). `businessWeekdays` are 0 (Mon) – 6 (Sun), at
 * least one; `closedDays` are ISO `yyyy-mm-dd` dates. The 383.51 window is
 * fixed by the regulation (read-only `window` sentence, not in the form).
 */
export const citationSettingsFormSchema = z.object({
  courtReminderDays: reminderDaysSchema,
  pleadByReminderDays: reminderDaysSchema,
  courtDateMissingDays: wholeNumber(1, 180),
  resultReminderEveryDays: wholeNumber(1, 30),
  seriousSpeedMph: wholeNumber(1, CITATION_SERIOUS_SPEED_MAX_MPH),
  convictionNoticeDays: wholeNumber(1, 30),
  defaultOwnerUserUuid: z.string().nullable(),
  likelyAction: z.enum(["hold", "warn"]),
  noticesForNonCdl: z.boolean(),
  businessWeekdays: z
    .array(z.number().int().min(0).max(6))
    .min(1, "Pick at least one business day of the week."),
  observeFederalHolidays: z.boolean(),
  closedDays: z
    .array(z.iso.date("Pick a date."))
    .max(
      CITATION_CLOSED_DAYS_MAX_COUNT,
      `Keep at most ${CITATION_CLOSED_DAYS_MAX_COUNT} closed days.`,
    ),
});

export type CitationSettingsFormValues = z.infer<typeof citationSettingsFormSchema>;
