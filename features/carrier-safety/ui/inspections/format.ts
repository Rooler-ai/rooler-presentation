/**
 * Pure display helpers for the inspections group (§7 inspections, §8 crashes,
 * §14 violation categories). Same rule as `lib/format`: `null` / `undefined`
 * means "FMCSA didn't say" and renders "—", never "No" or "0".
 */
import type {
  CarriersGetCarrierViolationCategoriesParams,
  InspectionSmsImpact,
  InspectionVehicle,
  InspectionViolationItem,
  ViolationCategoryMonth,
} from "@/shared/api/generated/models";

import { DASH, formatCount, formatDate, formatMonth } from "../../lib";

type Maybe<T> = T | null | undefined;

const ROMAN = ["I", "II", "III", "IV", "V", "VI"] as const;

/** CVSA level `2` → "II"; outside 1–6 → the number itself; null → "—". */
export function levelRoman(level: Maybe<number>): string {
  if (level === null || level === undefined || !Number.isFinite(level)) return DASH;
  return ROMAN[level - 1] ?? String(level);
}

/** `2, "Walk-Around"` → "Level II — Walk-Around" (the backend names the level). */
export function levelLabel(level: Maybe<number>, levelName: Maybe<string>): string {
  const name = levelName?.trim();
  if (level === null || level === undefined) return name || DASH;
  return name ? `Level ${levelRoman(level)} — ${name}` : `Level ${levelRoman(level)}`;
}

/** FMCSA's local HHMM: `"0735"` → "7:35 AM"; anything else → null. */
export function formatHhmm(value: Maybe<string>): string | null {
  const match = value ? /^(\d{1,2}):?(\d{2})$/.exec(value.trim()) : null;
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = match[2];
  if (hours > 23 || Number(minutes) > 59) return null;
  const suffix = hours < 12 ? "AM" : "PM";
  return `${hours % 12 === 0 ? 12 : hours % 12}:${minutes} ${suffix}`;
}

/** `"0735", "0815"` → "7:35 AM – 8:15 AM"; one side missing shows just the other. */
export function formatTimeRange(start: Maybe<string>, end: Maybe<string>): string {
  const from = formatHhmm(start);
  const to = formatHhmm(end);
  if (from && to) return `${from} – ${to}`;
  return from ?? to ?? DASH;
}

export type PillTone = "clean" | "warning" | "danger" | "unknown";

export interface CountPill {
  text: string;
  tone: PillTone;
}

/** The row's violations pill: "✓ No Violations" only on a real 0; missing → "—". */
export function violationsPill(total: Maybe<number>): CountPill {
  if (total === null || total === undefined) return { text: `${DASH} Violations`, tone: "unknown" };
  if (total === 0) return { text: "✓ No Violations", tone: "clean" };
  return { text: `${formatCount(total)} Violation${total === 1 ? "" : "s"}`, tone: "warning" };
}

/** The row's out-of-service pill: "0 OOS" on a real 0, red when any; missing → "—". */
export function outOfServicePill(total: Maybe<number>): CountPill {
  if (total === null || total === undefined) return { text: `${DASH} OOS`, tone: "unknown" };
  return { text: `${formatCount(total)} OOS`, tone: total === 0 ? "clean" : "danger" };
}

/** A headline count's colour: `tone` when above zero, plain on 0, muted when FMCSA didn't say. */
export function countTone(value: Maybe<number>, tone: PillTone): PillTone {
  if (value === null || value === undefined) return "unknown";
  return value > 0 ? tone : "clean";
}

/** "SW 7" — FMCSA's severity weight; `null` means SMS doesn't score the code. */
export function severityPill(weight: Maybe<number>): string {
  return weight === null || weight === undefined ? "Not scored" : `SW ${weight}`;
}

/** "Vehicle Maintenance · Brakes, All Others" — the BASIC and SMS group; null when neither. */
export function basicGroupLine(violation: InspectionViolationItem): string | null {
  const parts = [violation.basic_name?.trim(), violation.group?.trim()].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

const NOT_COUNTED_COPY: Record<string, string> = {
  not_scored_by_sms: "Not scored by SMS",
  duplicate_code: "Repeat of a code already counted on this inspection — 0 pts",
};

/**
 * The scoring line under a violation:
 * "severity 0 · OOS +2 = 2 counted × time weight 3 = 6 pts today".
 * An uncounted violation says why instead; null when FMCSA gave nothing to show.
 */
export function violationScoreLine(violation: InspectionViolationItem): string | null {
  const reason = violation.not_counted_reason;
  const reasonCopy = reason ? (NOT_COUNTED_COPY[reason] ?? reason.replace(/_/g, " ")) : null;
  if (violation.counted === false && reasonCopy) return reasonCopy;
  const severity = violation.severity_weight;
  if (severity === null || severity === undefined) return reasonCopy;
  const oos = violation.oos_weight ?? 0;
  const counted = violation.counted_weight ?? severity + oos;
  const weighted =
    oos > 0
      ? `severity ${severity} · OOS +${oos} = ${counted} counted`
      : `severity ${severity} = ${counted} counted`;
  const timeWeight = violation.time_weight;
  if (timeWeight === null || timeWeight === undefined) return weighted;
  const points = violation.points ?? counted * timeWeight;
  return `${weighted} × time weight ${timeWeight} = ${formatCount(points)} pts today`;
}

/**
 * When the estimate changes next: "time weight 3 → 2 on 04/11/2027 · ages out
 * of SMS on 10/12/2028". Either half is left out when the backend omits it.
 */
export function timeWeightLine(impact: InspectionSmsImpact): string | null {
  const parts: string[] = [];
  const weight = impact.time_weight;
  if (weight !== undefined && weight > 1 && impact.time_weight_drops_on) {
    parts.push(
      `time weight ${weight} → ${weight - 1} on ${formatDate(impact.time_weight_drops_on)}`,
    );
  }
  if (impact.ages_out_on) parts.push(`ages out of SMS on ${formatDate(impact.ages_out_on)}`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Which unit a violation was written against: `unit_number` null = the driver. */
export function violationUnitKind(
  violation: InspectionViolationItem,
  vehicles: readonly InspectionVehicle[] | undefined,
): "driver" | "vehicle" | "trailer" {
  if (violation.unit_number === null || violation.unit_number === undefined) return "driver";
  const unit = vehicles?.find((vehicle) => vehicle.unit_number === violation.unit_number);
  return unit?.category === "trailer" ? "trailer" : "vehicle";
}

/** The equipment table's chip: "Truck" / "Trailer" / the report's own unit type. */
export function vehicleKindLabel(vehicle: InspectionVehicle): string {
  if (vehicle.category === "power_unit") return "Truck";
  if (vehicle.category === "trailer") return "Trailer";
  return vehicle.unit_type?.trim() || DASH;
}

/** `118300` → "118,300 lbs". */
export function formatPounds(value: Maybe<number>): string {
  return value === null || value === undefined ? DASH : `${formatCount(value)} lbs`;
}

/** "3690313 (IN)" — plate and state, either may be missing. */
export function formatPlate(plate: Maybe<string>, state: Maybe<string>): string {
  const p = plate?.trim();
  const s = state?.trim();
  if (p && s) return `${p} (${s})`;
  return p || (s ? `(${s})` : DASH);
}

/** "1–25 of 22,085" for a pager; "0 of 0" on an empty page. */
export function pageRangeLabel(offset: number, count: number, total: number): string {
  if (count === 0) return `0 of ${formatCount(total)}`;
  return `${formatCount(offset + 1)}–${formatCount(offset + count)} of ${formatCount(total)}`;
}

/* -------------------------------------------------------------------------- */
/* Crashes (§8)                                                               */
/* -------------------------------------------------------------------------- */

export interface CrashSeverity {
  label: string;
  tone: PillTone;
}

/**
 * A crash's severity chip, worst first: fatal, injury, tow-away. FMCSA's
 * `fatalities` / `injuries` default to 0 on the wire; a `null` tow-away is
 * unknown, so a crash with no deaths, injuries or known tow says "—".
 */
export function crashSeverity(crash: {
  fatalities?: number;
  injuries?: number;
  tow_away?: boolean | null;
}): CrashSeverity {
  if ((crash.fatalities ?? 0) > 0) {
    return {
      label: `${formatCount(crash.fatalities)} ${crash.fatalities === 1 ? "fatality" : "fatalities"}`,
      tone: "danger",
    };
  }
  if ((crash.injuries ?? 0) > 0) {
    return {
      label: `${formatCount(crash.injuries)} ${crash.injuries === 1 ? "injury" : "injuries"}`,
      tone: "warning",
    };
  }
  if (crash.tow_away === true) return { label: "Tow-away", tone: "warning" };
  if (crash.tow_away === false) return { label: "No injuries", tone: "clean" };
  return { label: DASH, tone: "unknown" };
}

/* -------------------------------------------------------------------------- */
/* Violation categories (§14)                                                 */
/* -------------------------------------------------------------------------- */

export type CategoryRange = "6mo" | "1yr" | "2yr" | "all";

export const CATEGORY_RANGES: readonly { value: CategoryRange; label: string }[] = [
  { value: "6mo", label: "6mo" },
  { value: "1yr", label: "1yr" },
  { value: "2yr", label: "2yr" },
  { value: "all", label: "All" },
];

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * The request for a range chip: 2yr is FMCSA's own 24-month window
 * (`period=current`), All is everything (`period=all`, the backend default),
 * 6mo / 1yr narrow the current window with `since`. `now` is injectable for tests.
 */
export function categoryRangeParams(
  range: CategoryRange,
  now: Date = new Date(),
): CarriersGetCarrierViolationCategoriesParams {
  if (range === "all") return { period: "all" };
  if (range === "2yr") return { period: "current" };
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  since.setUTCMonth(since.getUTCMonth() - (range === "6mo" ? 6 : 12));
  return { period: "current", since: isoDay(since) };
}

/**
 * The 11 buckets' colours, fixed by key so a period change never reshuffles
 * them: the five chart steps, then the brand accents (tokens only, no hex).
 * There are fewer distinct hues than buckets, so the rarest buckets (drug &
 * alcohol, cargo) share a hue family with a big one.
 */
const CATEGORY_COLORS: Record<string, string> = {
  speeding_reckless: "var(--chart-1)",
  brakes: "var(--chart-5)",
  lights_reflectors: "var(--accent-yellow)",
  hours_of_service: "var(--chart-2)",
  tires_wheels: "var(--chart-3)",
  inspection_repair: "var(--chart-4)",
  other: "var(--label-tertiary)",
  driver_qualification: "var(--accent-violet)",
  seatbelts_safety_equipment: "var(--accent-orange)",
  drug_alcohol: "var(--accent-red)",
  cargo_securement: "var(--accent-green)",
};

const FALLBACK_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--accent-violet)",
];

export function categoryColor(key: string, index = 0): string {
  return CATEGORY_COLORS[key] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length]!;
}

/** Every bucket's colour for one response, so chart, chips and list agree (unknown keys by position). */
export function categoryColors(categories: readonly { key: string }[]): Record<string, string> {
  return Object.fromEntries(
    categories.map((category, index) => [category.key, categoryColor(category.key, index)]),
  );
}

export type CategoryChartRow = { month: string; label: string } & Record<string, string | number>;

/**
 * `months` → one row per month for a stacked chart. Inside `counts` a missing
 * key genuinely means 0 (the backend sends every month, zeros included).
 */
export function categoryChartRows(
  months: readonly ViolationCategoryMonth[],
  keys: readonly string[],
): CategoryChartRow[] {
  return months.map((entry) => {
    const row: CategoryChartRow = { month: entry.month, label: formatMonth(entry.month) };
    for (const key of keys) row[key] = entry.counts?.[key] ?? 0;
    return row;
  });
}
