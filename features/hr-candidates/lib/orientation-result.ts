import { isAxiosError } from "axios";
import { z } from "zod";

import type {
  OrientationFormRead,
  OrientationResultRequest,
  RecordReviewedKind,
  TopicRead,
} from "@/shared/api/generated/models";
import { toIsoDate } from "@/shared/lib/format";

import {
  browserTimeZone,
  futureInstant,
  instantInZone,
  isValidTimeZone,
  zonedTime,
} from "./event-step";

/**
 * "Record orientation" (docs/guides/hr/08, backend `services/orientation.py`):
 * the form's values, its Zod rules (the backend's, so a save rarely meets a
 * 422), the request it maps to, and the next-session suggestions of a no-show.
 */

/** `OrientationResultRequest.result`. */
export type OrientationResultKind = "completed" | "partial" | "no_show";

/**
 * The result toggle. "Partly completed" (`partial`): at least one topic
 * covered, the required ones left unchecked carry over to a next session,
 * and the driver doesn't sign (the backend asks for a sign-off on Completed
 * only).
 */
export const ORIENTATION_RESULT_OPTIONS: { value: OrientationResultKind; label: string }[] = [
  { value: "completed", label: "Completed" },
  { value: "partial", label: "Partly completed" },
  { value: "no_show", label: "No-show" },
];

export const isOfferedResult = (value: string | null | undefined): value is OrientationResultKind =>
  ORIENTATION_RESULT_OPTIONS.some((option) => option.value === value);

/** `RecordReviewed.kind` — the frame's three rows, in its order. */
export const RECORD_KINDS: RecordReviewedKind[] = ["mvr", "psp", "pev"];
export const RECORD_LABELS: Record<RecordReviewedKind, string> = {
  mvr: "MVR",
  psp: "PSP report",
  pev: "Previous employer answers",
};

/** The backend's bounds (`MIN_HOURS`, `MAX_HOURS`, `MAX_FOLLOW_UPS`, `FOLLOW_UP_DAYS`). */
export const HOURS_MIN = 0.5;
export const HOURS_MAX = 12;
export const MAX_FOLLOW_UPS = 20;
export const FOLLOW_UP_DAYS = 5;

/** The next session's "Pick a date later" radio value (the suggestions are ISO instants). */
export const PICK_DATE_LATER = "later";
/** The next session's "Choose a date and time" radio value — the time is in `next_session_custom`. */
export const PICK_CUSTOM_DATE = "custom";

/**
 * The next session as the request carries it: a suggested slot's instant, the
 * custom local time as an instant (null when it isn't in the future), or
 * nothing for "Pick a date later" / no pick.
 */
export const nextSessionInstant = (
  values: Pick<OrientationResultValues, "next_session" | "next_session_custom">,
  now: Date = new Date(),
): string | null => {
  if (values.next_session === PICK_CUSTOM_DATE)
    return futureInstant(values.next_session_custom, now);
  if (!values.next_session || values.next_session === PICK_DATE_LATER) return null;
  return values.next_session;
};

const HOURS_PATTERN = /^\d{1,2}(\.\d)?$/;

const topicValue = z.object({
  key: z.string(),
  covered: z.boolean(),
  note: z.string().max(2000, "Keep each topic note under 2000 characters."),
});

const followUpValue = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Name the follow-up.")
    .max(255, "Keep each follow-up under 255 characters."),
  due_on: z.string().nullable(),
});

/** The form as it holds itself (strings for inputs, "" = nothing picked). */
export const orientationResultSchema = z
  .object({
    result: z.enum(["completed", "partial", "no_show"]),
    session_date: z.string(),
    hours: z.string().trim(),
    location: z.string().trim().max(255, "Keep the location under 255 characters."),
    /** "" = nobody picked; the current user's uuid stands for "You". */
    instructor_user_uuid: z.string(),
    records_reviewed: z.object({ mvr: z.boolean(), psp: z.boolean(), pev: z.boolean() }),
    topics: z.array(topicValue),
    follow_ups: z.array(followUpValue).max(MAX_FOLLOW_UPS, `Up to ${MAX_FOLLOW_UPS} follow-ups.`),
    /**
     * A suggested slot's ISO instant, {@link PICK_DATE_LATER},
     * {@link PICK_CUSTOM_DATE} or "" — no-show / partial only.
     */
    next_session: z.string(),
    /** The custom `YYYY-MM-DDTHH:MM` (local) when `next_session` is {@link PICK_CUSTOM_DATE}. */
    next_session_custom: z.string(),
    driver_sign_mode: z.enum(["", "send", "device"]),
    driver_typed_name: z.string().trim().max(255, "Keep the name under 255 characters."),
    driver_confirmed: z.boolean(),
  })
  .superRefine((values, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });

    // The backend refuses a next session that isn't in the future (422).
    const customNotFuture =
      values.result !== "completed" &&
      values.next_session === PICK_CUSTOM_DATE &&
      futureInstant(values.next_session_custom) === null;
    if (customNotFuture) {
      issue(
        "next_session_custom",
        values.next_session_custom ? "Pick a date in the future." : "Pick the date and time.",
      );
    }

    if (values.result === "no_show") {
      if (!values.next_session)
        issue("next_session", "Pick a new date, or choose to pick one later.");
      return;
    }
    if (!values.instructor_user_uuid) issue("instructor_user_uuid", "Pick the instructor.");
    const hours = Number(values.hours);
    if (!HOURS_PATTERN.test(values.hours) || hours < HOURS_MIN || hours > HOURS_MAX) {
      issue("hours", "Enter how many hours it took, 0.5 to 12, one decimal.");
    }
    if (values.result === "partial") {
      if (!values.topics.some((t) => t.covered))
        issue("topics", "Check at least one topic you covered.");
      if (!values.next_session) issue("next_session", "Pick when to finish the rest.");
      return;
    }
    // Completed. Required topics are left to the backend, so its sentence
    // ("… is required. Check it, or save as partly completed.") is the one shown.
    if (!values.driver_sign_mode) issue("driver_sign_mode", "Choose how the driver signs.");
    if (values.driver_sign_mode === "device") {
      if (!values.driver_typed_name) {
        issue("driver_typed_name", "The driver types their full name here.");
      }
      if (!values.driver_confirmed) {
        issue("driver_confirmed", "The driver needs to tick the confirmation.");
      }
    }
  });

export type OrientationResultValues = z.infer<typeof orientationResultSchema>;

/**
 * Topics the backend requires before Completed: available, and required or
 * carried over from an earlier partly completed session.
 */
export const requiredTopicKeys = (topics: TopicRead[], carriedOver: string[] = []): string[] => {
  const carried = new Set(carriedOver);
  return topics
    .filter((t) => t.available !== false && (t.required || carried.has(t.key)))
    .map((t) => t.key);
};

/**
 * Required topics left unchecked — what makes Completed answer 422, and what
 * a Partly completed session carries over to the next one (the backend's
 * `carry_over`).
 */
export const missingRequiredTopics = (
  topics: TopicRead[],
  covered: { key: string; covered: boolean }[],
  carriedOver: string[] = [],
): string[] => {
  const done = new Set(covered.filter((t) => t.covered).map((t) => t.key));
  return requiredTopicKeys(topics, carriedOver).filter((key) => !done.has(key));
};

const asString = (value: unknown): string => (typeof value === "string" ? value : "");

/**
 * The form's starting values: the latest saved version when there is one
 * (each save is a new version), else the event's date and place with the
 * current user as instructor. The driver's confirmation is never stored, so
 * it starts unticked.
 */
export const orientationDefaults = (
  form: OrientationFormRead,
  meUuid: string | null | undefined,
): OrientationResultValues => {
  const latest = form.latest ?? null;
  const savedTopics = new Map(
    (latest?.topics ?? []).map((t) => [asString(t.key), t] as const).filter(([key]) => key),
  );
  const savedRecords = new Map(
    (latest?.records_reviewed ?? []).map((r) => [asString(r.kind), r.reviewed === true] as const),
  );
  // A saved result the toggle doesn't offer opens as Completed, its session and topics kept.
  const result: OrientationResultKind =
    latest && isOfferedResult(latest.result) ? latest.result : "completed";
  const signMode = latest?.driver_sign_mode;

  return {
    result,
    session_date: latest?.session_date ?? toIsoDate(new Date(form.event.scheduled_at)),
    hours: latest?.hours != null ? String(latest.hours) : "",
    location: latest?.location ?? form.event.location ?? "",
    instructor_user_uuid: latest?.instructor?.uuid ?? meUuid ?? "",
    records_reviewed: {
      mvr: savedRecords.get("mvr") ?? false,
      psp: savedRecords.get("psp") ?? false,
      pev: savedRecords.get("pev") ?? false,
    },
    topics: form.topics.map((t) => {
      const saved = savedTopics.get(t.key);
      return {
        key: t.key,
        covered: t.available !== false && saved?.covered === true,
        note: asString(saved?.note),
      };
    }),
    follow_ups: (latest?.follow_ups ?? [])
      .map((f) => ({ label: asString(f.label), due_on: asString(f.due_on) || null }))
      .filter((f) => f.label),
    // A saved version doesn't keep its next session (that is the rebooked event).
    next_session: "",
    next_session_custom: "",
    driver_sign_mode: signMode === "send" || signMode === "device" ? signMode : "",
    driver_typed_name: latest?.driver_typed_name ?? "",
    driver_confirmed: false,
  };
};

const orNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

/**
 * Values → `OrientationResultRequest`, per result:
 * - no-show sends only the new date (or "pick later") — no topics, sign-off,
 *   or location (a location here would rename the rebooked session's place);
 * - partial sends the session and topics plus the next session, no sign-off;
 * - completed sends the session, topics, follow-ups and sign-off.
 * Unavailable topics never go as covered; an empty note goes as null.
 */
export const toOrientationRequest = (
  values: OrientationResultValues,
  topics: TopicRead[],
): OrientationResultRequest => {
  const nextSession = nextSessionInstant(values);
  const pickLater = values.next_session === PICK_DATE_LATER;

  if (values.result === "no_show") {
    return {
      result: "no_show",
      instructor_user_uuid: orNull(values.instructor_user_uuid),
      next_session_at: nextSession,
      pick_date_later: pickLater,
    };
  }

  const available = new Set(topics.filter((t) => t.available !== false).map((t) => t.key));
  const session: OrientationResultRequest = {
    result: values.result,
    session_date: orNull(values.session_date),
    hours: values.hours.trim() ? Number(values.hours) : null,
    location: orNull(values.location),
    instructor_user_uuid: orNull(values.instructor_user_uuid),
    records_reviewed: RECORD_KINDS.map((kind) => ({
      kind,
      reviewed: values.records_reviewed[kind],
    })),
    topics: values.topics
      .filter((t) => topics.some((known) => known.key === t.key))
      .map((t) => ({
        key: t.key,
        covered: available.has(t.key) && t.covered,
        note: orNull(t.note),
      })),
    follow_ups: values.follow_ups.map((f) => ({ label: f.label.trim(), due_on: f.due_on })),
  };

  if (values.result === "partial") {
    return { ...session, next_session_at: nextSession, pick_date_later: pickLater };
  }
  const device = values.driver_sign_mode === "device";
  return {
    ...session,
    driver_sign_mode: values.driver_sign_mode || null,
    driver_typed_name: device ? orNull(values.driver_typed_name) : null,
    driver_confirmed: device && values.driver_confirmed,
  };
};

/** "Add, due in 5 days" — the due date a new follow-up gets (the backend's default). */
export const defaultFollowUpDue = (now: Date = new Date()): string => {
  const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + FOLLOW_UP_DAYS);
  return toIsoDate(due);
};

/**
 * The no-show's next-session suggestions (the backend offers none): the next
 * `count` weekdays from the later of the event's day and today, at the
 * event's time of day, each still in the future — all read on the clock of
 * `timeZone`, the event's `timezone` (the company's, which the backend books
 * and texts the driver in), else the viewer's. Each slot is that zone's wall
 * time turned into an instant with `instantInZone`, so a DST change between
 * the event and the slot keeps the hour (9:00 AM CDT → 9:00 AM CST).
 */
export const suggestNextSlots = (
  scheduledAt: string,
  timeZone?: string | null,
  now: Date = new Date(),
  count = 2,
): Date[] => {
  const original = new Date(scheduledAt);
  if (Number.isNaN(original.getTime())) return [];
  const zone = isValidTimeZone(timeZone) ? timeZone : browserTimeZone();
  const at = zonedTime(original, zone);
  const ahead = original.getTime() > now.getTime();
  const from = ahead ? at : zonedTime(now, zone);
  // A calendar day counter (UTC only as plain date arithmetic, no zone in it).
  const day = new Date(Date.UTC(from.year, from.month - 1, from.day));
  // Never the event's own slot: start from the day after it when it is still ahead.
  if (ahead) day.setUTCDate(day.getUTCDate() + 1);
  const slots: Date[] = [];
  for (let guard = 0; slots.length < count && guard < 14; guard += 1) {
    const weekday = day.getUTCDay();
    const slot = instantInZone(
      {
        year: day.getUTCFullYear(),
        month: day.getUTCMonth() + 1,
        day: day.getUTCDate(),
        hour: at.hour,
        minute: at.minute,
      },
      zone,
    );
    if (weekday !== 0 && weekday !== 6 && slot.getTime() > now.getTime()) slots.push(slot);
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return slots;
};

/**
 * "Wed, Oct 21, 8:00 AM CDT" — in `timeZone` (the event's), else the
 * viewer's, its short name always shown.
 */
export const formatSlot = (date: Date, timeZone?: string | null): string =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone: isValidTimeZone(timeZone) ? timeZone : undefined,
  }).format(date);

/**
 * The save's 422 "Before you can save" body — `{detail: {message, errors}}`,
 * `errors` plain strings — or null for any other error (a Pydantic 422 has an
 * array `detail`; that and the rest go to `showApiErrorToast`).
 */
export const orientationSaveErrors = (
  error: unknown,
): { message: string; errors: string[] } | null => {
  if (!isAxiosError(error) || error.response?.status !== 422) return null;
  const detail = (error.response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail !== "object" || detail === null || Array.isArray(detail)) return null;
  const { message, errors } = detail as { message?: unknown; errors?: unknown };
  if (!Array.isArray(errors) || !errors.every((e) => typeof e === "string")) return null;
  return {
    message: typeof message === "string" ? message : "Fix these before saving.",
    errors: errors as string[],
  };
};

/** The driver's first name for the frame's lines ("Send to Andre to sign"). */
export const firstName = (fullName: string): string =>
  fullName.trim().split(/\s+/)[0] || "the driver";
