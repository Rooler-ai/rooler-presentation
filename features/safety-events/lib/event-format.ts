import { capitalize } from "@/shared/lib/format";

/**
 * Display helpers for safety events (handoff 10). Pure — the zone is passed
 * in, so tests pin it.
 */

const HAS_OFFSET = /(Z|[+-]\d{2}:?\d{2})$/i;

/**
 * `occurred_at` is UTC stored naive by the sweep ("2026-10-02T19:11:00"):
 * read it as UTC, not as the browser's local time. A value that already
 * carries an offset is taken as is. `null` for anything unparseable.
 */
export const parseEventInstant = (value: string | null | undefined): Date | null => {
  if (!value) return null;
  const date = new Date(HAS_OFFSET.test(value) ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

const zonedFormatter = (timeZone: string | undefined, withYear: boolean) => {
  const key = `${timeZone ?? ""}|${withYear}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat("en-US", {
        timeZone,
        month: "short",
        day: "numeric",
        ...(withYear ? { year: "numeric" } : {}),
        hour: "numeric",
        minute: "2-digit",
      });
    } catch {
      // An IANA name this browser doesn't know: the viewer's own zone instead.
      formatter = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        ...(withYear ? { year: "numeric" } : {}),
        hour: "numeric",
        minute: "2-digit",
      });
    }
    formatterCache.set(key, formatter);
  }
  return formatter;
};

/**
 * "Oct 2, 2026, 2:11 PM" in the company's zone (`timeZone`; the viewer's when
 * missing). "—" when the value can't be read.
 */
export const formatEventTime = (
  value: string | null | undefined,
  timeZone?: string | null,
): string => {
  const date = parseEventInstant(value);
  if (!date) return "—";
  return zonedFormatter(timeZone ?? undefined, true).format(date);
};

/** The provider may send no place (`location: null`) — never coordinates. */
export const LOCATION_NOT_REPORTED = "Location not reported";

export const eventLocationLabel = (location: string | null | undefined): string =>
  location?.trim() ? location : LOCATION_NOT_REPORTED;

const signedPoints = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

/**
 * Score points on the driver list and detail: "−5.6" what the event costs,
 * "+1.4" what a dismissal gives back. `null` (not counted, older than 90 days,
 * company list) → "—", never 0.
 */
export const formatScoreDelta = (value: number | null | undefined): string =>
  value === null || value === undefined ? "—" : signedPoints.format(value);

/** "Carlos" from "Carlos Medina" — the call button's "Set up a call with {driver}". */
export const firstName = (fullName: string | null | undefined): string | null => {
  const first = fullName?.trim().split(/\s+/)[0];
  return first || null;
};

/** "0.1" events per 1,000 miles; `null` (miles unknown) → "—". */
export const formatRate = (value: number | null | undefined): string =>
  value === null || value === undefined
    ? "—"
    : new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);

const sentenceCase = (value: string): string => {
  const words = value.trim().replace(/[_-]+/g, " ").toLowerCase();
  return words ? capitalize(words) : "";
};

/** "Samsara": the event's provider; empty when missing. */
export const providerName = (provider: string | null | undefined): string =>
  provider ? sentenceCase(provider) : "";

/**
 * "Needs review": the provider's own coaching state (display only — Rooler's
 * review is the Status column); empty when missing.
 */
export const providerCoachingLabel = (status: string | null | undefined): string =>
  status ? sentenceCase(status) : "";

/**
 * The score cell's second line: what a dismissal gives back. "+1.4 back" on a
 * dismissed event, "+1.4 if dismissed" on one still counted; `null` without a
 * figure.
 */
export const dismissalLine = (
  givesBack: number | null | undefined,
  dismissed: boolean,
): string | null => {
  if (givesBack === null || givesBack === undefined || givesBack === 0) return null;
  const points = signedPoints.format(Math.abs(givesBack));
  return dismissed ? `${points} back` : `${points} if dismissed`;
};

/** One alert of a grouped event for the hover list: "2:11 PM · 74 mph in a 60". */
export const alertLine = (
  alert: {
    occurred_at: string;
    speed_mph?: number | null;
    posted_speed_limit_mph?: number | null;
    detail?: string | null;
  },
  timeZone?: string | null,
): string => {
  const speed =
    alert.speed_mph !== null && alert.speed_mph !== undefined
      ? alert.posted_speed_limit_mph !== null && alert.posted_speed_limit_mph !== undefined
        ? `${Math.round(alert.speed_mph)} mph in a ${Math.round(alert.posted_speed_limit_mph)}`
        : `${Math.round(alert.speed_mph)} mph`
      : null;
  return [formatEventTime(alert.occurred_at, timeZone), alert.detail?.trim() || speed]
    .filter(Boolean)
    .join(" · ");
};

const dayFormatter = (timeZone: string | undefined, withYear: boolean) => {
  const key = `day|${timeZone ?? ""}|${withYear}`;
  let formatter = formatterCache.get(key);
  if (!formatter) {
    const options: Intl.DateTimeFormatOptions = {
      month: "short",
      day: "numeric",
      ...(withYear ? { year: "numeric" } : {}),
    };
    try {
      formatter = new Intl.DateTimeFormat("en-US", { ...options, timeZone });
    } catch {
      formatter = new Intl.DateTimeFormat("en-US", options);
    }
    formatterCache.set(key, formatter);
  }
  return formatter;
};

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A day: "Nov 3" this year, "Nov 3, 2025" otherwise. Takes a date-only value
 * (`due_on`, "2026-11-03" — read as that calendar day, no zone shift) or an
 * instant (`marked_at`, `completed_at` — shown in `timeZone`). "—" when unreadable.
 */
export const formatEventDay = (
  value: string | null | undefined,
  timeZone?: string | null,
  now: Date = new Date(),
): string => {
  if (!value) return "—";
  const dateOnly = DATE_ONLY.exec(value);
  if (dateOnly) {
    const [, year = "", month = "", day = ""] = dateOnly;
    const date = new Date(Date.UTC(+year, +month - 1, +day, 12));
    if (Number.isNaN(date.getTime())) return "—";
    return dayFormatter("UTC", date.getUTCFullYear() !== now.getUTCFullYear()).format(date);
  }
  const date = parseEventInstant(value);
  if (!date) return "—";
  const zone = timeZone ?? undefined;
  const year = (d: Date) =>
    dayFormatter(zone, true)
      .formatToParts(d)
      .find((p) => p.type === "year")?.value;
  return dayFormatter(zone, year(date) !== year(now)).format(date);
};
/**
 * The alert that set the event's reading — the fastest one of a speeding group
 * (the dialog's red row, Figma 5966:98728). Null with fewer than two alerts or
 * no speeds: there is nothing to tell apart.
 */
export const peakAlertUuid = (
  alerts: readonly { uuid: string; speed_mph?: number | null }[],
): string | null => {
  if (alerts.length < 2) return null;
  let peak: { uuid: string; speed: number } | null = null;
  for (const alert of alerts) {
    if (alert.speed_mph == null) continue;
    if (!peak || alert.speed_mph > peak.speed) peak = { uuid: alert.uuid, speed: alert.speed_mph };
  }
  return peak?.uuid ?? null;
};
