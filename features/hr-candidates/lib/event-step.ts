import type { EventRead } from "@/shared/api/generated/models";

/** The two pipeline steps backed by a scheduled event (docs/guides/hr/02b). */
export type EventStepKey = "orientation" | "road_test";

/** The inline results each event takes (`EventResultRequest.outcome`). */
export const EVENT_OUTCOMES: Record<EventStepKey, { value: string; label: string }[]> = {
  road_test: [
    { value: "passed", label: "Passed" },
    { value: "failed", label: "Failed" },
    { value: "no_show", label: "No-show" },
  ],
  orientation: [
    { value: "attended", label: "Attended" },
    { value: "no_show", label: "No-show" },
  ],
};

/**
 * The operations 49 CFR 391.31(c) says a road test covers — mirrored from the
 * backend's `services/events.ROAD_TEST_OPERATIONS` (not in the generated types).
 * The filed certificate prints each one as covered or not.
 */
export const ROAD_TEST_OPERATIONS: { key: string; label: string }[] = [
  { key: "pretrip_inspection", label: "Pretrip inspection" },
  { key: "coupling", label: "Coupling and uncoupling of combination units, if applicable" },
  { key: "placing_in_operation", label: "Placing the vehicle in operation" },
  { key: "controls_emergency", label: "Use of the vehicle's controls and emergency equipment" },
  {
    key: "traffic_passing",
    label: "Operating the vehicle in traffic and while passing other vehicles",
  },
  { key: "turning", label: "Turning the vehicle" },
  { key: "braking", label: "Braking, and slowing the vehicle by means other than braking" },
  { key: "backing_parking", label: "Backing and parking the vehicle" },
];

/** `EventRead.state` → the text colour of its pill (the label is the backend's `state_label`). */
export const EVENT_STATE_CLASS: Record<string, string> = {
  scheduled: "text-primary",
  overdue: "text-accent-orange",
  passed: "text-accent-green",
  attended: "text-accent-green",
  waived: "text-accent-green",
  partial: "text-accent-orange",
  failed: "text-accent-red",
  no_show: "text-accent-red",
  cancelled: "text-label-tertiary",
  rescheduled: "text-label-tertiary",
};

/** A result can be recorded from this long before the start (the backend's `EARLY_RESULT_GRACE`). */
const EARLY_RESULT_GRACE_MS = 60 * 60 * 1000;

/** Results after which the event is rescheduled without clearing it first. */
const RESCHEDULABLE = new Set(["failed", "no_show", "partial"]);
/** Results that "Change" can clear. */
const HAS_RESULT = new Set(["passed", "attended", "failed", "no_show", "partial", "waived"]);
/** Results that complete the step — Accept CDL is refused after them. */
const DONE = new Set(["passed", "attended", "waived"]);

/**
 * Step statuses that close the step by hand (override, skip, waive, Move to
 * Active). Schedule / result / Accept CDL answer 409 "already complete" then;
 * the step row's own Reopen / Undo is the way back.
 */
export const CLOSED_STEP_STATUSES = new Set([
  "done",
  "overridden",
  "skipped",
  "waived",
  "not_needed",
]);

/** What can be done to the step's live event, from its state alone (permissions come on top). */
export interface EventActions {
  schedule: boolean;
  recordResult: boolean;
  reschedule: boolean;
  cancel: boolean;
  /** "Change": clear the recorded result, the step reopens. */
  change: boolean;
  /** Road test only: waive it on a verified CDL (49 CFR 391.33). */
  acceptCdl: boolean;
}

/**
 * The transitions of docs/guides/hr/02b "States and transitions". A live
 * event that was cancelled is no event at all: schedule a new one. A result
 * is taken from an hour before the start (the backend refuses earlier). A
 * step closed by hand with no result on its event takes no event command
 * that would complete it again.
 */
export const eventActions = (
  stepKey: EventStepKey,
  event: EventRead | null,
  stepStatus: string,
  now: Date = new Date(),
): EventActions => {
  const state = event?.state;
  if (CLOSED_STEP_STATUSES.has(stepStatus) && !(state !== undefined && HAS_RESULT.has(state))) {
    return {
      schedule: false,
      recordResult: false,
      reschedule: false,
      cancel: state === "scheduled" || state === "overdue",
      change: false,
      acceptCdl: false,
    };
  }
  const open = !event || state === "cancelled" || state === "rescheduled";
  const pending = state === "scheduled" || state === "overdue";
  const started =
    event !== null &&
    new Date(event.scheduled_at).getTime() - EARLY_RESULT_GRACE_MS <= now.getTime();
  return {
    schedule: open,
    recordResult: pending && (state === "overdue" || started),
    reschedule: pending || (state !== undefined && RESCHEDULABLE.has(state)),
    cancel: pending,
    change: state !== undefined && HAS_RESULT.has(state),
    acceptCdl: stepKey === "road_test" && !(state !== undefined && DONE.has(state)),
  };
};

/**
 * A local `YYYY-MM-DDTHH:MM` (what `DateTimeField` yields) → an ISO instant,
 * or `null` when it is empty, invalid or not in the future — the backend
 * answers 422 "Pick a date in the future" otherwise.
 */
export const futureInstant = (local: string, now: Date = new Date()): string | null => {
  if (!local) return null;
  const date = new Date(local);
  if (Number.isNaN(date.getTime()) || date.getTime() <= now.getTime()) return null;
  return date.toISOString();
};

/** `EventScheduleRequest.duration_minutes` bounds. */
export const DURATION_MIN = 15;
export const DURATION_MAX = 720;

/**
 * Time zones without a library — `Intl` only. An event's `timezone` is the
 * company's IANA zone (events don't store their own; the backend books and
 * texts in it). The browser knows every IANA zone's rules, so a zone's UTC
 * offset at an instant comes from formatting that instant with
 * `timeZoneName: "longOffset"` ("GMT+05:00", "GMT-05:00", or "GMT" for UTC);
 * DST is in the offset the browser reports for that very instant.
 */

/** True when `Intl` knows the zone (an unknown one makes it throw `RangeError`). */
export const isValidTimeZone = (timeZone: string | null | undefined): timeZone is string => {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    // Not a zone this browser knows: callers fall back to the viewer's zone.
    return false;
  }
};

/** The viewer's own IANA zone. */
export const browserTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The zone's UTC offset at `date`, in minutes east of UTC (Asia/Tashkent → 300, CDT → -300). */
export const zoneOffsetMinutes = (date: Date, timeZone: string): number => {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" })
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value;
  const match = /^GMT([+-])(\d{2}):?(\d{2})?$/.exec(name ?? "");
  if (!match) return 0; // "GMT" — UTC itself.
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === "-" ? -minutes : minutes;
};

/** A wall-clock date and time in some zone; `month` is 1–12. */
export interface ZonedTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

/** What a clock in `timeZone` reads at `date`. */
export const zonedTime = (date: Date, timeZone: string): ZonedTime => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour") % 24,
    minute: get("minute"),
  };
};

/**
 * The instant a clock in `timeZone` reads `time`. Reads the wall time as if
 * it were UTC and subtracts the zone's offset at that guess; across a DST
 * change the offset at the result can differ, so it is re-read there and the
 * answer is the one whose own offset agrees with the one used. A time that
 * occurs twice when clocks fall back gets its first (daylight) occurrence; a
 * time skipped by spring-forward (2:30 AM on the change night) has no agreeing
 * offset and lands an hour later (3:30 AM daylight) — as a clock would.
 */
export const instantInZone = (time: ZonedTime, timeZone: string): Date => {
  const asUtc = Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute);
  const offsetAt = (ms: number) => zoneOffsetMinutes(new Date(ms), timeZone) * 60_000;
  const firstOffset = offsetAt(asUtc);
  const first = asUtc - firstOffset;
  const secondOffset = offsetAt(first);
  if (secondOffset === firstOffset) return new Date(first);
  const second = asUtc - secondOffset;
  if (offsetAt(second) === secondOffset) return new Date(second);
  return new Date(Math.max(first, second));
};

/** The zone's short name at `date` — "CDT", "CST", "GMT+5", "UTC". */
export const zoneShortName = (date: Date, timeZone: string): string =>
  new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" })
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value ?? timeZone;

/**
 * Event times with the timezone named — "Oct 24, 2026, 12:00 AM GMT+5" — in
 * the viewer's timezone (`viewerZone` only pins it in tests). When the
 * event's `timezone` (the company's) reads a different clock at that instant,
 * its local time follows: "… · Oct 23, 02:00 PM CDT (company time)". "—" when
 * invalid.
 */
export const formatEventTime = (
  iso: string,
  eventZone?: string | null,
  viewerZone?: string,
): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const viewer = viewerZone ?? browserTimeZone();
  const own = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone: viewer,
  }).format(date);
  if (
    !isValidTimeZone(eventZone) ||
    zoneOffsetMinutes(date, eventZone) === zoneOffsetMinutes(date, viewer)
  ) {
    return own;
  }
  const company = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
    timeZone: eventZone,
  }).format(date);
  return `${own} · ${company} (company time)`;
};

/**
 * Event states whose backend `sub_line` only restates the date and time
 * (`services/events.sub_line`'s last branch: "Fri, Oct 23, 2026, 07:00 PM ·
 * Dallas terminal", printed in UTC) — the details line already shows both, in
 * the viewer's timezone. Every other state's sub line carries something else:
 * "Needs outcome · 2 days overdue", "No-show · reschedule to continue",
 * "Passed · recorded Oct 23, 2026", "CDL accepted instead · …".
 */
const DATE_ONLY_SUB_LINE_STATES = new Set(["scheduled", "cancelled", "rescheduled"]);

/**
 * The backend's sub line when it adds to the event's time, place and state
 * pill, else null (a result with no recorded time comes back as just the
 * state label — the pill already says it).
 */
export const eventSubLine = (
  event: Pick<EventRead, "state" | "state_label" | "sub_line">,
): string | null => {
  const line = event.sub_line?.trim();
  if (!line || DATE_ONLY_SUB_LINE_STATES.has(event.state) || line === event.state_label) {
    return null;
  }
  return line;
};
