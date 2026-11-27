import { z } from "zod";

/** `telegram_speeding_min_over_mph` bounds (handoff 10 "Settings"). */
export const SAFETY_SPEEDING_MIN_OVER_MPH = 1;
export const SAFETY_SPEEDING_MAX_OVER_MPH = 60;

/** `coaching_due_days` bounds and default (handoff 10 "Coaching"). */
export const SAFETY_COACHING_MIN_DUE_DAYS = 1;
export const SAFETY_COACHING_MAX_DUE_DAYS = 90;
export const SAFETY_COACHING_DEFAULT_DUE_DAYS = 7;

/** `discipline_review_days` bounds and default (handoff 10 "Warnings, then charges"). */
export const SAFETY_DISCIPLINE_MIN_REVIEW_DAYS = 1;
export const SAFETY_DISCIPLINE_MAX_REVIEW_DAYS = 30;
export const SAFETY_DISCIPLINE_DEFAULT_REVIEW_DAYS = 3;

/** `training_repeat_window_days` bounds and default (safety handoff 15 "Events settings"); 0 = never. */
export const SAFETY_TRAINING_REPEAT_MIN_DAYS = 0;
export const SAFETY_TRAINING_REPEAT_MAX_DAYS = 730;
export const SAFETY_TRAINING_REPEAT_DEFAULT_DAYS = 90;

const repeatDaysMessage = `Enter a whole number from ${SAFETY_TRAINING_REPEAT_MIN_DAYS} to ${SAFETY_TRAINING_REPEAT_MAX_DAYS}.`;

const reviewDaysMessage = `Enter a whole number from ${SAFETY_DISCIPLINE_MIN_REVIEW_DAYS} to ${SAFETY_DISCIPLINE_MAX_REVIEW_DAYS}.`;

const coachingDaysMessage = `Enter a whole number from ${SAFETY_COACHING_MIN_DUE_DAYS} to ${SAFETY_COACHING_MAX_DUE_DAYS}.`;

const speedingMessage = `Enter a whole number from ${SAFETY_SPEEDING_MIN_OVER_MPH} to ${SAFETY_SPEEDING_MAX_OVER_MPH}.`;

/**
 * Administration › Safety › Safety events & Telegram — the page's one form
 * (`GET/PATCH /safety/events/settings`). `eventTypesDefault` mirrors
 * `telegram_event_types_default`: "Use the recommended set" turns it on and the
 * save sends `telegram_event_types: null`. A number left empty holds `NaN`
 * (the settings number input's "empty"), which `z.number` rejects.
 */
export const safetyEventSettingsFormSchema = z.object({
  eventTypes: z.array(z.string()),
  eventTypesDefault: z.boolean(),
  speedingMinOverMph: z
    .number({ error: speedingMessage })
    .int(speedingMessage)
    .min(SAFETY_SPEEDING_MIN_OVER_MPH, speedingMessage)
    .max(SAFETY_SPEEDING_MAX_OVER_MPH, speedingMessage),
  statusUpdates: z.boolean(),
  /** `telegram_topic_by` — how a group with Topics on is split: per event type (default), per driver, or none. */
  topicBy: z.enum(["event_type", "driver", "none"]),
  /** `driver_app_events` — what the driver app lists: only coached events (default) or every event as it comes in. */
  driverAppEvents: z.enum(["coached", "all"]),
  /** `coaching_due_days` — a new coaching is due this many days after it opens. */
  coachingDueDays: z
    .number({ error: coachingDaysMessage })
    .int(coachingDaysMessage)
    .min(SAFETY_COACHING_MIN_DUE_DAYS, coachingDaysMessage)
    .max(SAFETY_COACHING_MAX_DUE_DAYS, coachingDaysMessage),
  /** `discipline_review_days` — an unreviewed ladder step gets safety a "review it" card after this many days. */
  disciplineReviewDays: z
    .number({ error: reviewDaysMessage })
    .int(reviewDaysMessage)
    .min(SAFETY_DISCIPLINE_MIN_REVIEW_DAYS, reviewDaysMessage)
    .max(SAFETY_DISCIPLINE_MAX_REVIEW_DAYS, reviewDaysMessage),
  /** `training_owner_uuid` — the default coach; `null` = the safety manager. */
  trainingOwnerUuid: z.string().nullable(),
  /** `training_repeat_window_days` — passed the same lesson within this many days → a coach call; 0 = never. */
  trainingRepeatWindowDays: z
    .number({ error: repeatDaysMessage })
    .int(repeatDaysMessage)
    .min(SAFETY_TRAINING_REPEAT_MIN_DAYS, repeatDaysMessage)
    .max(SAFETY_TRAINING_REPEAT_MAX_DAYS, repeatDaysMessage),
});

export type SafetyEventSettingsFormValues = z.infer<typeof safetyEventSettingsFormSchema>;
