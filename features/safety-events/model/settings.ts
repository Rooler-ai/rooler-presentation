import type {
  ForwardOption,
  SafetyEventSettingsRead,
  SafetyEventSettingsUpdate,
} from "@/shared/api/generated/models";
import {
  SAFETY_COACHING_DEFAULT_DUE_DAYS,
  SAFETY_DISCIPLINE_DEFAULT_REVIEW_DAYS,
  SAFETY_TRAINING_REPEAT_DEFAULT_DAYS,
  type SafetyEventSettingsFormValues,
} from "@/shared/schemas";

/** The next `telegram_event_types` after a checkbox flips, in the options' order. */
export const toggleEventType = (
  selected: readonly string[],
  optionKeys: readonly string[],
  key: string,
  on: boolean,
): string[] => {
  const next = new Set(selected);
  if (on) next.add(key);
  else next.delete(key);
  return optionKeys.filter((k) => next.has(k));
};

/** The recommended set (`default_on`), in the options' order. */
export const defaultEventTypes = (options: readonly ForwardOption[]): string[] =>
  options.filter((o) => o.default_on).map((o) => o.key);

/** A read → the form (event types kept in the options' order, unknown keys dropped). */
export const settingsToFormValues = (
  settings: SafetyEventSettingsRead,
): SafetyEventSettingsFormValues => {
  const selected = new Set(settings.telegram_event_types);
  return {
    eventTypes: settings.options.map((o) => o.key).filter((k) => selected.has(k)),
    eventTypesDefault: settings.telegram_event_types_default,
    speedingMinOverMph: settings.telegram_speeding_min_over_mph,
    statusUpdates: settings.telegram_status_updates,
    topicBy: settings.telegram_topic_by ?? "event_type",
    driverAppEvents: settings.driver_app_events ?? "coached",
    coachingDueDays: settings.coaching_due_days ?? SAFETY_COACHING_DEFAULT_DUE_DAYS,
    disciplineReviewDays: settings.discipline_review_days ?? SAFETY_DISCIPLINE_DEFAULT_REVIEW_DAYS,
    trainingOwnerUuid: settings.training_owner?.uuid ?? null,
    trainingRepeatWindowDays:
      settings.training_repeat_window_days ?? SAFETY_TRAINING_REPEAT_DEFAULT_DAYS,
  };
};

const sameKeys = (a: readonly string[], b: readonly string[]) => {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((k) => set.has(k));
};

/**
 * The PATCH body: only the fields that differ from the read. Back on the
 * recommended set → `telegram_event_types: null` (the backend's "reset").
 * `{}` = nothing to save.
 */
export const formValuesToPatch = (
  values: SafetyEventSettingsFormValues,
  settings: SafetyEventSettingsRead,
): SafetyEventSettingsUpdate => {
  const loaded = settingsToFormValues(settings);
  const body: SafetyEventSettingsUpdate = {};
  if (values.eventTypesDefault) {
    if (!loaded.eventTypesDefault) body.telegram_event_types = null;
  } else if (loaded.eventTypesDefault || !sameKeys(values.eventTypes, loaded.eventTypes)) {
    body.telegram_event_types = values.eventTypes;
  }
  if (values.speedingMinOverMph !== loaded.speedingMinOverMph) {
    body.telegram_speeding_min_over_mph = values.speedingMinOverMph;
  }
  if (values.statusUpdates !== loaded.statusUpdates) {
    body.telegram_status_updates = values.statusUpdates;
  }
  if (values.topicBy !== loaded.topicBy) {
    body.telegram_topic_by = values.topicBy;
  }
  if (values.driverAppEvents !== loaded.driverAppEvents) {
    body.driver_app_events = values.driverAppEvents;
  }
  if (values.coachingDueDays !== loaded.coachingDueDays) {
    body.coaching_due_days = values.coachingDueDays;
  }
  if (values.disciplineReviewDays !== loaded.disciplineReviewDays) {
    body.discipline_review_days = values.disciplineReviewDays;
  }
  if (values.trainingOwnerUuid !== loaded.trainingOwnerUuid) {
    body.training_owner_uuid = values.trainingOwnerUuid;
  }
  if (values.trainingRepeatWindowDays !== loaded.trainingRepeatWindowDays) {
    body.training_repeat_window_days = values.trainingRepeatWindowDays;
  }
  return body;
};

/** Backend field → the form's field (a 422's `loc`). */
const FIELD_FOR_API: Record<string, keyof SafetyEventSettingsFormValues> = {
  telegram_event_types: "eventTypes",
  telegram_speeding_min_over_mph: "speedingMinOverMph",
  telegram_status_updates: "statusUpdates",
  telegram_topic_by: "topicBy",
  driver_app_events: "driverAppEvents",
  coaching_due_days: "coachingDueDays",
  training_owner_uuid: "trainingOwnerUuid",
  discipline_review_days: "disciplineReviewDays",
  training_repeat_window_days: "trainingRepeatWindowDays",
};

export type SettingsFieldError = {
  field: keyof SafetyEventSettingsFormValues | null;
  message: string;
};

type ResponseLike = { status?: number; data?: unknown };

/** The axios response behind an error (raw axios error, or an app error's `originalError`). */
const responseOf = (error: unknown): ResponseLike | undefined => {
  if (typeof error !== "object" || error === null) return undefined;
  const direct = (error as { response?: ResponseLike }).response;
  if (direct && typeof direct === "object") return direct;
  const original = (error as { originalError?: unknown }).originalError;
  return original && original !== error ? responseOf(original) : undefined;
};

/**
 * A failed save's 422 as field messages: FastAPI's `detail: [{loc, msg}]` (a
 * range check) lands on its field, a string `detail` ("Unknown event type …")
 * on the field it names, or the form (`field: null`). `null` = not a 422.
 */
export const readSettingsFieldErrors = (error: unknown): SettingsFieldError[] | null => {
  const response = responseOf(error);
  if (response?.status !== 422) return null;
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;

  if (typeof detail === "string" && detail.trim()) {
    const named = Object.keys(FIELD_FOR_API).find((api) => detail.includes(api));
    const field = named ? FIELD_FOR_API[named]! : /event type/i.test(detail) ? "eventTypes" : null;
    return [{ field, message: detail }];
  }
  if (!Array.isArray(detail)) return [];
  return detail.flatMap((item): SettingsFieldError[] => {
    if (typeof item !== "object" || item === null) return [];
    const { loc, msg } = item as { loc?: unknown; msg?: unknown };
    if (typeof msg !== "string") return [];
    const api = Array.isArray(loc)
      ? loc.find((part): part is string => typeof part === "string" && part in FIELD_FOR_API)
      : undefined;
    return [{ field: api ? FIELD_FOR_API[api]! : null, message: msg }];
  });
};
