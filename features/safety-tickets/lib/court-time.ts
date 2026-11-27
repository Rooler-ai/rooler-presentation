/*
 * The court's date and time live in the court's own time zone (company sites
 * + Safety 14 follow-ups, item 10): the form takes the wall clock as the court
 * prints it, `court_at` goes out with that zone's offset for that date
 * (daylight saving included), and the list and page show it back in that
 * zone with its abbreviation. Pure, so the offset maths is unit-tested.
 */

/** The US time zones a court can sit in (IANA names; the backend 422s anything else). */
export const COURT_TIMEZONES: ReadonlyArray<{ value: string; label: string }> = [
  { value: "America/New_York", label: "Eastern — New York" },
  { value: "America/Detroit", label: "Eastern — Detroit" },
  { value: "America/Indiana/Indianapolis", label: "Eastern — Indianapolis" },
  { value: "America/Kentucky/Louisville", label: "Eastern — Louisville" },
  { value: "America/Chicago", label: "Central — Chicago" },
  { value: "America/Indiana/Knox", label: "Central — Knox, Indiana" },
  { value: "America/Menominee", label: "Central — Menominee" },
  { value: "America/North_Dakota/Center", label: "Central — North Dakota" },
  { value: "America/Denver", label: "Mountain — Denver" },
  { value: "America/Boise", label: "Mountain — Boise" },
  { value: "America/Phoenix", label: "Mountain, no daylight saving — Phoenix" },
  { value: "America/Los_Angeles", label: "Pacific — Los Angeles" },
  { value: "America/Anchorage", label: "Alaska — Anchorage" },
  { value: "America/Adak", label: "Hawaii-Aleutian — Adak" },
  { value: "Pacific/Honolulu", label: "Hawaii — Honolulu" },
  { value: "America/Puerto_Rico", label: "Atlantic — Puerto Rico" },
];

/**
 * The select's "use the state's zone" choice. Radix forbids an empty item, so
 * going back to the state's zone after picking one needs a value of its own;
 * the form treats it like `""`.
 */
export const COURT_TIMEZONE_FROM_STATE = "from_state";

/**
 * States with two time zones: the court's zone can't come from the state, so
 * a person picks it (the backend's `MULTI_ZONE_STATES`, `services/rules.py`).
 */
export const MULTI_ZONE_STATES: ReadonlySet<string> = new Set([
  "AK",
  "FL",
  "ID",
  "IN",
  "KS",
  "KY",
  "MI",
  "NE",
  "ND",
  "OR",
  "SD",
  "TN",
  "TX",
]);

const zones = (codes: string, zone: string): [string, string][] =>
  codes.split(" ").map((code) => [code, zone]);

/**
 * One-zone states → their zone: the backend's `STATE_TIMEZONES`
 * (`hr/hiring/services/pev_rules.py`) without the two-zone states. The server
 * fills `court_timezone` from it when nobody picks one; the form uses the same
 * table so the offset it sends is the one the server will read the time in.
 */
const STATE_ZONE: ReadonlyMap<string, string> = new Map([
  ...zones("CT DE DC GA ME MD MA NH NJ NY NC OH PA RI SC VT VA WV", "America/New_York"),
  ...zones("AL AR IL IA LA MN MS MO OK WI", "America/Chicago"),
  ...zones("CO MT NM UT WY", "America/Denver"),
  ["AZ", "America/Phoenix"],
  ...zones("CA NV WA", "America/Los_Angeles"),
  ["HI", "Pacific/Honolulu"],
  ["PR", "America/Puerto_Rico"],
]);

const normState = (state: string | null | undefined): string => (state ?? "").trim().toUpperCase();

/** The state's own zone, or `null` for a two-zone or unknown state. */
export const courtZoneForState = (state: string | null | undefined): string | null => {
  const code = normState(state);
  return MULTI_ZONE_STATES.has(code) ? null : (STATE_ZONE.get(code) ?? null);
};

/** Whether the court's zone must be picked because the state has two. */
export const stateNeedsCourtZone = (state: string | null | undefined): boolean =>
  MULTI_ZONE_STATES.has(normState(state));

/** The zone the court time is read in: the one picked, else the state's (null = none). */
export const effectiveCourtZone = (
  picked: string | null | undefined,
  state: string | null | undefined,
): string | null =>
  picked && picked !== COURT_TIMEZONE_FROM_STATE ? picked : courtZoneForState(state);

/**
 * A court date and time with no zone to read them in (a two-zone state, nobody
 * picked): saving would stamp the viewer's own offset on the court's clock.
 */
export const courtZoneMissing = (values: {
  court_date: string;
  court_time: string;
  court_timezone: string;
  state: string;
}): boolean =>
  Boolean(values.court_date && values.court_time) &&
  stateNeedsCourtZone(values.state) &&
  !effectiveCourtZone(values.court_timezone, values.state);

/** "Central — Chicago"; the raw name for a zone off the list. */
export const courtZoneLabel = (zone: string): string =>
  COURT_TIMEZONES.find((option) => option.value === zone)?.label ?? zone;

/** The select's options: the state's zone first, then the US zones (plus a saved odd one). */
export function courtZoneOptions(
  state: string | null | undefined,
  current?: string | null,
): { value: string; label: string }[] {
  const stateZone = courtZoneForState(state);
  const first = {
    value: COURT_TIMEZONE_FROM_STATE,
    label: stateZone ? `The state's zone (${courtZoneLabel(stateZone)})` : "The state's zone",
  };
  const options = [first, ...COURT_TIMEZONES];
  if (
    current &&
    current !== COURT_TIMEZONE_FROM_STATE &&
    !COURT_TIMEZONES.some((option) => option.value === current)
  ) {
    options.splice(1, 0, { value: current, label: current });
  }
  return options;
}

/* ------------------------------------------------------------- offsets */

const pad = (n: number): string => String(n).padStart(2, "0");

const partsFormatter = (timeZone: string) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

/** The zone's wall clock at an instant, as numbers. */
function wallClock(utcMs: number, timeZone: string) {
  const parts: Record<string, number> = {};
  for (const part of partsFormatter(timeZone).formatToParts(new Date(utcMs))) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year ?? 1970,
    month: parts.month ?? 1,
    day: parts.day ?? 1,
    hour: (parts.hour ?? 0) % 24,
    minute: parts.minute ?? 0,
    second: parts.second ?? 0,
  };
}

/** The zone's offset from UTC at an instant, in minutes (Chicago in July → -300). */
export function zoneOffsetMinutes(utcMs: number, timeZone: string): number {
  const w = wallClock(utcMs, timeZone);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60000);
}

const formatOffset = (minutes: number): string => {
  const sign = minutes >= 0 ? "+" : "-";
  const abs = Math.abs(minutes);
  return `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
};

const isValidZone = (timeZone: string): boolean => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
};

/**
 * The court's wall clock (`YYYY-MM-DD`, `HH:MM`) in `timeZone` → an ISO
 * date-time with that zone's offset on that date, e.g. `2026-11-20T09:00:00-06:00`.
 * A date without a time is 9:00. No date → null. Without a zone (a two-zone
 * state nobody picked yet) the viewer's own offset is used, as before.
 */
export function toCourtAt(date: string, time: string, timeZone: string | null): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const clock = /^\d{2}:\d{2}$/.test(time) ? time : "09:00";
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const [hh, mm] = clock.split(":").map(Number) as [number, number];
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  if (Number.isNaN(wall)) return null;
  let offset: number;
  if (timeZone && isValidZone(timeZone)) {
    // The offset at "wall read as UTC" is a guess; re-check at the instant it
    // gives, so a date across a daylight-saving change gets its own offset.
    const first = zoneOffsetMinutes(wall, timeZone);
    const second = zoneOffsetMinutes(wall - first * 60000, timeZone);
    offset = second;
  } else {
    offset = -new Date(y, m - 1, d, hh, mm).getTimezoneOffset();
  }
  return `${date}T${clock}:00${formatOffset(offset)}`;
}

/** An ISO date-time → the court's wall clock `{date, time}` in `timeZone` (else the viewer's). */
export function fromCourtAt(
  value: string | null | undefined,
  timeZone: string | null | undefined,
): { date: string; time: string } {
  if (!value) return { date: "", time: "" };
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return { date: "", time: "" };
  if (timeZone && isValidZone(timeZone)) {
    const w = wallClock(instant.getTime(), timeZone);
    return {
      date: `${w.year}-${pad(w.month)}-${pad(w.day)}`,
      time: `${pad(w.hour)}:${pad(w.minute)}`,
    };
  }
  return {
    date: `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`,
    time: `${pad(instant.getHours())}:${pad(instant.getMinutes())}`,
  };
}

/**
 * The court date for the list and the page: in the court's zone with its
 * abbreviation ("Nov 20, 2026, 09:00 AM CST"); without a zone, the viewer's
 * clock as before. "—" when missing.
 */
export function formatCourtAt(
  value: string | null | undefined,
  timeZone: string | null | undefined,
): string {
  if (!value) return "—";
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return "—";
  const zone = timeZone && isValidZone(timeZone) ? timeZone : undefined;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...(zone ? { timeZone: zone, timeZoneName: "short" } : {}),
  }).format(instant);
}
