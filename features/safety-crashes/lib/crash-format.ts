import type { SafetyTone } from "@/entities/safety";
import type { TestRequirementReadTone, TestsSummaryState } from "@/shared/api/generated/models";

/**
 * Pure display rules of the Crashes board (design-crashes.md §3–§5). Every
 * sentence the server writes (`preventability`, `tests.label`, `source_line`,
 * `title`, `lines`…) is shown as sent; this file only picks colours, builds
 * the few client-made strings (dates, severity chips, the card subtitles) and
 * reads the candidate's untyped `details`.
 */

const MONTH_DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const MONTH_DAY_YEAR = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** `yyyy-mm-dd` → a local calendar day (no UTC shift); null when unset or malformed. */
const parseDay = (value: string | null | undefined): Date | null => {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
};

/** "Oct 2, 2026" (— when unset). */
export const formatCrashDay = (value: string | null | undefined): string => {
  const day = parseDay(value);
  return day ? MONTH_DAY_YEAR.format(day) : "—";
};

/**
 * Where the crash happened, short: "Cookeville, TN" from the city and state,
 * else the place as reported ("I-40 W, mile 287"), else the state alone.
 */
export const crashPlace = (crash: {
  city?: string | null;
  state?: string | null;
  location?: string | null;
}): string | null => {
  const city = crash.city?.trim();
  const state = crash.state?.trim();
  if (city && state) return `${city}, ${state}`;
  return city || crash.location?.trim() || state || null;
};

/** The crash page's title (Figma 6159:97016): "Crash · Oct 2, 2026 · Cookeville, TN". */
export const crashTitle = (crash: {
  occurred_on?: string | null;
  city?: string | null;
  state?: string | null;
  location?: string | null;
}): string => {
  const day = formatCrashDay(crash.occurred_on);
  return ["Crash", day === "—" ? null : day, crashPlace(crash)].filter(Boolean).join(" · ");
};

/** "Oct 2" in `today`'s year, "Dec 2, 2024" otherwise (the table's date cell). */
export const formatCrashDayShort = (value: string | null | undefined, today: Date): string => {
  const day = parseDay(value);
  if (!day) return "—";
  return day.getFullYear() === today.getFullYear()
    ? MONTH_DAY.format(day)
    : MONTH_DAY_YEAR.format(day);
};

/** `HH:MM` (local, 24h) → "6:05 PM"; null when unset or malformed. */
export const formatClockTime = (value: string | null | undefined): string | null => {
  const match = value ? /^(\d{1,2}):(\d{2})/.exec(value) : null;
  if (!match) return null;
  const hours = Number(match[1]);
  if (hours > 23) return null;
  const suffix = hours < 12 ? "AM" : "PM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${match[2]} ${suffix}`;
};

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export interface SeverityChip {
  label: string;
  tone: SafetyTone;
}

/** Severity column chips: killed (red), injury / injuries (amber), Tow-away (neutral). */
export const severityChips = (crash: {
  fatalities?: number | null;
  injuries?: number | null;
  towaway?: boolean | null;
}): SeverityChip[] => {
  const chips: SeverityChip[] = [];
  if (crash.fatalities) chips.push({ label: `${crash.fatalities} killed`, tone: "danger" });
  if (crash.injuries) {
    chips.push({ label: plural(crash.injuries, "injury", "injuries"), tone: "warning" });
  }
  if (crash.towaway) chips.push({ label: "Tow-away", tone: "neutral" });
  return chips;
};

/**
 * Preventability chip colour, by the server's chip text (§5). `muted` is
 * secondary text on the neutral fill ("Not eligible", "Not reviewed").
 * `Filed` → blue and `Preventable` → neutral are our picks (G9); "Looks not
 * preventable" is blue too, as the crash page's chip (Figma 6166:97505);
 * anything unknown is neutral.
 */
export const preventabilityTone = (text: string | null | undefined): SafetyTone => {
  switch (text) {
    case "Looks not preventable":
    case "Request ready":
    case "Filed":
      return "info";
    case "Not preventable":
      return "success";
    case "Not eligible":
    case "Not reviewed":
    case null:
    case undefined:
      return "muted";
    default:
      return "neutral";
  }
};

/**
 * The Post-accident test chip's colour by `tests.state` (§5; `done_late` amber
 * is our pick; `not_required` green, as Figma 6159:96811 draws it).
 */
export const testsStateTone = (state: TestsSummaryState | null | undefined): SafetyTone => {
  switch (state) {
    case "done_on_time":
    case "not_required":
      return "success";
    case "required_open":
    case "reason_needed":
    case "not_confirmed":
    case "missed":
      return "danger";
    case "watch_for_ticket":
    case "done_late":
      return "warning";
    default:
      return "neutral";
  }
};

/** The 382.303 answer box colours by the server's `tone` (§0 table). */
export const VERDICT_TONE_CLASSES: Record<TestRequirementReadTone, { title: string; box: string }> =
  {
    grey: { title: "text-label-secondary", box: "border-line bg-surface-secondary" },
    red: { title: "text-accent-red", box: "border-accent-red/40 bg-accent-red/5" },
    amber: { title: "text-accent-orange", box: "border-accent-orange/40 bg-accent-orange/5" },
    green: { title: "text-accent-green", box: "border-accent-green/40 bg-accent-green/5" },
  };

/** Facts row "Driver ticketed". */
export const driverCitedLabel = (value: string | null | undefined): string => {
  if (value === "yes") return "Yes";
  if (value === "no") return "No";
  return "Not known yet";
};

/** Card 2 sub (G8: built from `not_preventable`, not hard-coded). */
export const notPreventableRemovedLine = (count: number): string =>
  `${plural(count, "crash", "crashes")} removed as not preventable`;

/** Card 1 sub. */
export const inSmsBreakdownLine = (summary: {
  injury?: number;
  fatal?: number;
  tow_away?: number;
}): string =>
  `${summary.injury ?? 0} with injuries · ${summary.fatal ?? 0} fatal · ${summary.tow_away ?? 0} tow-away`;

/**
 * The candidate pill (`6 points`, `1 point · leaves SMS Dec 3`). CandidateRead's
 * `details` is untyped (G5): read `points` and `leaves_sms_on` defensively and
 * draw nothing when neither is there.
 */
export const candidatePillText = (details: Record<string, unknown> | null | undefined) => {
  if (!details) return null;
  const points = typeof details.points === "number" ? details.points : null;
  const leavesDay =
    typeof details.leaves_sms_on === "string" ? parseDay(details.leaves_sms_on) : null;
  const parts: string[] = [];
  if (points !== null) parts.push(plural(points, "point", "points"));
  if (leavesDay) parts.push(`leaves SMS ${MONTH_DAY.format(leavesDay)}`);
  return parts.length > 0 ? parts.join(" · ") : null;
};

/** Register "Reports on file" cell. */
export const registerReportsText = (row: {
  reports_on_file?: string[];
  state_report_missing?: boolean;
}): { text: string; warn: boolean } => {
  if (row.reports_on_file && row.reports_on_file.length > 0) {
    return { text: row.reports_on_file.join(", "), warn: false };
  }
  if (row.state_report_missing) return { text: "State crash report missing", warn: true };
  return { text: "—", warn: false };
};

/** Register "Nearest city, state" cell. */
export const registerPlace = (row: {
  nearest_place?: string | null;
  city?: string | null;
  state?: string | null;
}): string => {
  if (row.nearest_place) return row.nearest_place;
  const parts = [row.city, row.state].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "—";
};

/** Crash file `kind` → label. */
export const CRASH_FILE_KIND_LABELS: Record<string, string> = {
  police_report: "Police report",
  photo: "Photo",
  video: "Video",
  insurer_form: "Insurer form",
  other: "Other",
};

/** DER page `level` → who it went to. */
export const pageLevelLabel = (level: number, role: string): string => {
  if (level === 1) return "Designated employer representative";
  if (level === 2) return "Safety";
  if (level === 3) return "Owner";
  return role;
};

/* ---------------------------------------------------------------------------
 * Crash time zone (FRONTEND-322 #14). A crash's times — when it happened, its
 * deadlines, its pages, the driver checks — print in the crash's own zone with
 * its abbreviation ("4:30 AM CST", `timezone_abbr`); a viewer whose clock is
 * elsewhere at that moment gets theirs in brackets ("4:30 AM CST (7:30 PM your
 * time)"). `viewerTimeZone` and `now` are parameters so tests don't depend on
 * the machine (vitest runs with TZ=UTC).
 * ------------------------------------------------------------------------- */

/** The zone fields every crash payload carries (`CrashDetail`, `CrashRead`). */
export interface CrashZone {
  /** IANA zone, e.g. "America/Chicago". */
  timezone?: string | null;
  /** "CST" / "CDT" at the crash moment (backend handoff 40). */
  timezone_abbr?: string | null;
}

export interface CrashTimeOptions {
  /** `auto` (default): the date only when the moment isn't today in the crash's zone. */
  date?: "auto" | "always" | "never";
  /** `false` drops the "(… your time)" bracket. */
  viewer?: boolean;
  /** Defaults to the browser's zone. */
  viewerTimeZone?: string;
  /** Defaults to the current time; decides "today" and the year. */
  now?: Date;
}

const browserZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The zone name when the runtime knows it, else undefined (a bad stored name). */
const knownZone = (timeZone: string | null | undefined): string | undefined => {
  const zone = timeZone?.trim();
  if (!zone) return undefined;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone;
  } catch {
    return undefined;
  }
};

/** ICU may put a narrow no-break space before AM/PM; the app's strings use a plain one. */
const plainSpaces = (text: string): string => text.replace(/[\u202f\u00a0]/g, " ");

const wallParts = (date: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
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
    second: get("second"),
  };
};

/** The zone's UTC offset at that instant, in minutes (CST = -360). */
export const zoneOffsetMinutes = (date: Date, timeZone: string): number => {
  const p = wallParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
};

const pad2 = (value: number) => String(value).padStart(2, "0");

/** `YYYY-MM-DD` of the instant in that zone. */
const dayKey = (date: Date, timeZone: string): string => {
  const p = wallParts(date, timeZone);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
};

/**
 * The zone's abbreviation at that instant ("CST", "CDT" — a 32-hour deadline can
 * cross a DST change). Where the runtime only knows an offset ("GMT+5"), the
 * server's `fallback` (the crash's `timezone_abbr`) is used instead.
 */
export const zoneAbbr = (date: Date, timeZone: string, fallback?: string | null): string => {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" })
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value;
  if (!name || (/^(GMT|UTC)/.test(name) && fallback?.trim())) return fallback?.trim() || name || "";
  return name;
};

const clockIn = (date: Date, timeZone: string): string =>
  plainSpaces(
    new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(date),
  );

const dateIn = (date: Date, timeZone: string, withYear: boolean): string =>
  new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(date);

const parseInstant = (value: string | Date | null | undefined): Date | null => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/**
 * One crash moment as the page prints it: "4:30 AM CST", "Nov 25, 3:00 PM CST"
 * (not today in the crash's zone), "Dec 2, 2025, 3:00 PM CST" (another year),
 * plus "(7:30 PM your time)" — "(Nov 25, 1:30 AM your time)" across midnight —
 * when the viewer's offset differs at that instant. A crash with no (or an
 * unknown) zone prints in the viewer's zone without the bracket. Null for an
 * empty or unreadable value.
 */
export const formatCrashTime = (
  value: string | Date | null | undefined,
  zone: CrashZone | null | undefined,
  options: CrashTimeOptions = {},
): string | null => {
  const date = parseInstant(value);
  if (!date) return null;
  const now = options.now ?? new Date();
  const viewerZone = knownZone(options.viewerTimeZone) ?? browserZone();
  const crashZone = knownZone(zone?.timezone);
  const tz = crashZone ?? viewerZone;

  const mode = options.date ?? "auto";
  const showDate = mode === "always" || (mode === "auto" && dayKey(date, tz) !== dayKey(now, tz));
  const otherYear = wallParts(date, tz).year !== wallParts(now, tz).year;
  const day = showDate ? `${dateIn(date, tz, otherYear)}, ` : "";
  const abbr = zoneAbbr(date, tz, crashZone ? zone?.timezone_abbr : null);
  const main = `${day}${clockIn(date, tz)}${abbr ? ` ${abbr}` : ""}`;

  if (
    options.viewer === false ||
    !crashZone ||
    zoneOffsetMinutes(date, crashZone) === zoneOffsetMinutes(date, viewerZone)
  )
    return main;
  const viewerDay =
    dayKey(date, viewerZone) !== dayKey(date, crashZone)
      ? `${dateIn(date, viewerZone, false)}, `
      : "";
  return `${main} (${viewerDay}${clockIn(date, viewerZone)} your time)`;
};

/** The crash's zone abbreviation for a label ("CST"): the server's, else the runtime's now. */
export const crashZoneLabel = (
  zone: CrashZone | null | undefined,
  now: Date = new Date(),
): string => {
  const crashZone = knownZone(zone?.timezone);
  if (zone?.timezone_abbr?.trim() && crashZone) return zone.timezone_abbr.trim();
  return zoneAbbr(now, crashZone ?? browserZone(), zone?.timezone_abbr);
};

/** The zone the crash's wall times are entered in: its own, else the viewer's. */
export const crashTimeZone = (zone: CrashZone | null | undefined): string =>
  knownZone(zone?.timezone) ?? browserZone();

/** An instant → `YYYY-MM-DDTHH:MM` on the zone's wall clock (a date-time field's value). */
export const toZoneWallTime = (value: string | Date, timeZone: string): string => {
  const date = parseInstant(value);
  if (!date) return "";
  const p = wallParts(date, timeZone);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}`;
};

/**
 * `YYYY-MM-DDTHH:MM` read on the zone's wall clock → the instant; null when
 * malformed. A time a DST change skips lands an hour later, as clocks do.
 */
export const fromZoneWallTime = (wall: string, timeZone: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(wall);
  if (!match) return null;
  const guess = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
  );
  const first = guess - zoneOffsetMinutes(new Date(guess), timeZone) * 60000;
  const second = guess - zoneOffsetMinutes(new Date(first), timeZone) * 60000;
  return new Date(second);
};
