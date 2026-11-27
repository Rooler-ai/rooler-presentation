import { addDays, differenceInCalendarDays, format, isValid, parseISO } from "date-fns";

import type { CompanyEventRead } from "@/shared/api/generated/models";

import {
  DEFAULT_SCHEDULE_DAYS_AHEAD,
  DEFAULT_SCHEDULE_DAYS_BACK,
  MAX_SCHEDULE_RANGE_DAYS,
  SCHEDULE_EVENT_STATES,
  SCHEDULE_STEP_FILTERS,
  SCHEDULE_STEP_LABELS,
  type ScheduleRange,
  type ScheduleStepFilter,
} from "../model/schedule";

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** A local date as `YYYY-MM-DD`. */
export const toDateKey = (date: Date): string => format(date, "yyyy-MM-dd");

/** `YYYY-MM-DD` → local midnight; anything else → null. */
export const parseDateKey = (value: string | null | undefined): Date | null => {
  if (!value || !DATE_KEY.test(value)) return null;
  const date = parseISO(value);
  return isValid(date) ? date : null;
};

export const defaultScheduleRange = (today: Date = new Date()): ScheduleRange => ({
  from: toDateKey(addDays(today, -DEFAULT_SCHEDULE_DAYS_BACK)),
  to: toDateKey(addDays(today, DEFAULT_SCHEDULE_DAYS_AHEAD)),
});

/** Days in a range, both ends counted. */
export const rangeDayCount = (from: Date, to: Date): number =>
  differenceInCalendarDays(to, from) + 1;

/** Ordered and cut to the backend's 92-day ceiling (the end moves, the start stays). */
export const clampScheduleRange = (from: Date, to: Date): ScheduleRange => {
  const [start, end] = from <= to ? [from, to] : [to, from];
  const lastAllowed = addDays(start, MAX_SCHEDULE_RANGE_DAYS - 1);
  return { from: toDateKey(start), to: toDateKey(end > lastAllowed ? lastAllowed : end) };
};

/** The window from the URL: both ends valid → ordered and clamped; otherwise the default. */
export const resolveScheduleRange = (
  fromParam: string | null,
  toParam: string | null,
  today: Date = new Date(),
): ScheduleRange => {
  const from = parseDateKey(fromParam);
  const to = parseDateKey(toParam);
  if (!from || !to) return defaultScheduleRange(today);
  return clampScheduleRange(from, to);
};

/** "Oct 19 – Nov 25, 2026" (year once when both ends share it). */
export const formatScheduleRange = (range: ScheduleRange): string => {
  const from = parseDateKey(range.from);
  const to = parseDateKey(range.to);
  if (!from || !to) return "";
  if (range.from === range.to) return format(from, "MMM d, yyyy");
  return from.getFullYear() === to.getFullYear()
    ? `${format(from, "MMM d")} – ${format(to, "MMM d, yyyy")}`
    : `${format(from, "MMM d, yyyy")} – ${format(to, "MMM d, yyyy")}`;
};

export const isScheduleStepFilter = (value: string | null): value is ScheduleStepFilter =>
  SCHEDULE_STEP_FILTERS.some((step) => step.value === value);

export const isScheduleEventState = (value: string | null): value is string =>
  SCHEDULE_EVENT_STATES.some((state) => state.value === value);

export const scheduleStepLabel = (stepKey: string): string =>
  SCHEDULE_STEP_LABELS[stepKey] ?? stepKey.replace(/_/g, " ");

/** An IANA zone `Intl` accepts, else `undefined` (the browser's own). */
const usableTimeZone = (timeZone: string | null | undefined): string | undefined => {
  if (!timeZone) return undefined;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    // An unknown zone name is not an error to report — fall back to local time.
    return undefined;
  }
};

/** The calendar day an instant falls on in a zone, as `YYYY-MM-DD`. */
export const eventDayKey = (iso: string, timeZone?: string | null): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: usableTimeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
};

/** "1:00 PM CDT" — the event's time in its own zone. */
export const formatEventTime = (iso: string, timeZone?: string | null): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: usableTimeZone(timeZone),
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
};

/** "60 min", "1 h 30 min", "2 h". */
export const formatDuration = (minutes: number | null | undefined): string | null => {
  if (!minutes || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
};

/** "Today · Mon, Oct 26" / "Tomorrow · …" / "Yesterday · …" / "Wed, Oct 28, 2026". */
export const formatDayHeading = (dayKey: string, today: Date = new Date()): string => {
  const day = parseDateKey(dayKey);
  if (!day) return dayKey;
  const offset = differenceInCalendarDays(day, today);
  const relative =
    offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : offset === -1 ? "Yesterday" : null;
  const sameYear = day.getFullYear() === today.getFullYear();
  const label = format(day, sameYear ? "EEE, MMM d" : "EEE, MMM d, yyyy");
  return relative ? `${relative} · ${label}` : label;
};

export interface ScheduleDay {
  key: string;
  events: CompanyEventRead[];
}

/** Rows (already soonest first) grouped by the day they fall on in their own zone. */
export const groupEventsByDay = (events: readonly CompanyEventRead[]): ScheduleDay[] => {
  const days: ScheduleDay[] = [];
  const index = new Map<string, ScheduleDay>();
  for (const event of events) {
    const key = eventDayKey(event.scheduled_at, event.timezone);
    let day = index.get(key);
    if (!day) {
      day = { key, events: [] };
      index.set(key, day);
      days.push(day);
    }
    day.events.push(event);
  }
  return days;
};

/**
 * One staff member, read off the event: the generated name of its schema follows
 * the backend's collisions (a second `UserRef` made it `AppHrHiringSchemasEventsUserRef`).
 */
type EventStaff = NonNullable<CompanyEventRead["staff"]>[number];

/** The staff on the event (instructor / examiner), names joined; none → null. */
export const staffNames = (staff: readonly EventStaff[] | null | undefined): string | null => {
  const names = (staff ?? []).map((user) => user.full_name).filter(Boolean);
  return names.length > 0 ? names.join(", ") : null;
};

/** The candidate page of the event's case. */
export const candidateHref = (scopeKey: string, caseUuid: string): string =>
  `/hr/candidates/${caseUuid}`;
