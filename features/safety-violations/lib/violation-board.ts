import { format, isValid, parse } from "date-fns";

import type {
  BasicPointsMap,
  GridInspection,
  TopUnit,
  ViolationRow,
  ViolationSummary,
} from "@/shared/api/generated/models";

/**
 * The summary with the carrier flag of BAC-486 (`hazmat_carrier`), spelled
 * out while the local client predates it — the same type once regenerated.
 */
export type ViolationSummaryRead = ViolationSummary & { hazmat_carrier?: boolean };

/** The scored BASICs a violation can carry (HM only for a hazmat carrier). */
export type ScoredBasic = keyof BasicPointsMap;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Card order of the mockup (VM, UD, HOS, DF, CS), HM appended for a hazmat carrier. */
export const BASIC_CARD_ORDER: readonly ScoredBasic[] = ["VM", "UD", "HOS", "DF", "CS", "HM"];

/** "By inspection" column order of the mockup (UD, HOS, VM, DF, CS), HM appended. */
export const GRID_BASIC_ORDER: readonly ScoredBasic[] = ["UD", "HOS", "VM", "DF", "CS", "HM"];

/** Chart stack, bottom → top: VM, UD, HOS (the mockup's three), then the rest. */
export const CHART_STACK_ORDER: readonly ScoredBasic[] = ["VM", "UD", "HOS", "DF", "CS", "HM"];

/**
 * Whether to show Hazmat (a card, a grid column, a chart series): the
 * carrier's own flag (`hazmat_carrier`, BAC-486 — not the period's data), and
 * still when the period carries HM violations or points, so a stray HM line
 * never goes unseen.
 */
export function showsHazmat(summary: ViolationSummaryRead | undefined): boolean {
  if (!summary) return false;
  if (summary.hazmat_carrier) return true;
  const card = summary.by_basic.find((b) => b.basic === "HM");
  if (card && (card.count > 0 || card.points > 0)) return true;
  return summary.months.some((m) => (m.by_basic.HM ?? 0) > 0);
}

export interface BasicCardData {
  basic: ScoredBasic | "none";
  value: number;
  sub: string;
  empty: boolean;
}

/** The BASIC filter cards: points per BASIC, then "Not scored by SMS" (a count). */
export function basicCards(summary: ViolationSummary, withHazmat: boolean): BasicCardData[] {
  const scored = BASIC_CARD_ORDER.filter((b) => b !== "HM" || withHazmat).map((basic) => {
    const card = summary.by_basic.find((b) => b.basic === basic);
    const n = card?.count ?? 0;
    return {
      basic,
      value: card?.points ?? 0,
      sub: n > 0 ? `${count(n, "violation", "violations")} · points today` : "No violations",
      empty: n === 0,
    };
  });
  const notScored = summary.not_scored_count;
  return [
    ...scored,
    {
      basic: "none",
      value: notScored,
      sub:
        notScored > 0
          ? `${count(notScored, "violation", "violations")} · 0 points`
          : "No violations",
      empty: notScored === 0,
    },
  ];
}

export interface ChartMonth {
  /** `YYYY-MM`. */
  month: string;
  date: Date;
  byBasic: Record<ScoredBasic, number>;
  total: number;
}

const emptyByBasic = (): Record<ScoredBasic, number> => ({
  UD: 0,
  HOS: 0,
  VM: 0,
  DF: 0,
  CS: 0,
  HM: 0,
});

/**
 * The 12 bars of one year, January first — the calendar's chart (Figma
 * 6002:73568: Jan – Dec) — from the summary's `months[]`, zeros where a month
 * has nothing.
 */
export function yearMonths(summary: ViolationSummary, year: number): ChartMonth[] {
  const byMonth = new Map(summary.months.map((m) => [m.month, m]));
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(year, index, 1);
    const key = format(date, "yyyy-MM");
    const source = byMonth.get(key);
    const byBasic = emptyByBasic();
    if (source) {
      for (const basic of CHART_STACK_ORDER) byBasic[basic] = source.by_basic[basic] ?? 0;
    }
    return { month: key, date, byBasic, total: source?.total ?? 0 };
  });
}

/** The chart's y label: the tallest month rounded up to 10 (10 when empty). */
export const chartMax = (months: readonly ChartMonth[]): number =>
  Math.max(10, Math.ceil(Math.max(0, ...months.map((m) => m.total)) / 10) * 10);

/**
 * X tick: every column names its month (Figma 6046:88055; columns are at least
 * 54px, a long period scrolls); January adds 'YY.
 */
export function chartTick(months: readonly ChartMonth[], index: number): string | null {
  const month = months[index];
  if (!month) return null;
  return month.date.getMonth() === 0 ? format(month.date, "MMM ''yy") : format(month.date, "MMM");
}

/** Bar tooltip: "Oct 2026: 42 points". */
export const chartMonthTitle = (month: ChartMonth): string =>
  `${format(month.date, "MMM yyyy")}: ${count(month.total, "point", "points")}`;

/** The chart's aria-label: the non-empty months' tooltips. */
export const chartAriaLabel = (months: readonly ChartMonth[]): string =>
  `Bar chart of SMS points today by month of inspection. ${months
    .filter((m) => m.total > 0)
    .map(chartMonthTitle)
    .join(". ")}`;

/** "YYYY-MM-DD" → "Oct 13" / "Oct 13, 2025" outside `today`'s year; "—" when missing. */
export function shortDay(value: string | null | undefined, today: Date): string {
  if (!value) return "—";
  const date = parse(value, "yyyy-MM-dd", today);
  if (!isValid(date)) return "—";
  return date.getFullYear() === today.getFullYear()
    ? format(date, "MMM d")
    : format(date, "MMM d, yyyy");
}

/** The driver cell: the name, or the design's text for a missing one. */
export function driverText(
  row: Pick<ViolationRow, "driver" | "driver_state">,
  view: "code" | "none",
): string {
  switch (row.driver_state) {
    case "linked":
      return row.driver?.name ?? "—";
    case "none_of_yours":
      return "None of yours";
    case "not_picked":
      return view === "code" ? "Not picked yet" : "Not picked";
    case "no_driver":
      return "No driver";
    default:
      return row.driver?.name ?? "—";
  }
}

/** "level_2" → "2"; anything else as sent. */
export const levelNumber = (level: string | null | undefined): string | null =>
  level ? level.replace(/^level_/, "") : null;

/** The "By inspection" row sub: "Level 2 · TX · Luis Ortega · truck 226 · 1 OOS". */
export function gridRowSub(inspection: GridInspection, oosCount: number): string {
  const parts: string[] = [];
  const level = levelNumber(inspection.level);
  if (level) parts.push(`Level ${level}`);
  if (inspection.state) parts.push(inspection.state);
  if (inspection.record_source === "not_ours") parts.push("not our truck");
  else if (inspection.driver_state === "not_picked") parts.push("driver not picked");
  else if (inspection.driver_state === "none_of_yours") parts.push("none of yours");
  else if (inspection.driver_state === "no_driver") parts.push("no driver");
  else if (inspection.driver?.name) parts.push(inspection.driver.name);
  if (inspection.truck?.number) parts.push(`truck ${inspection.truck.number}`);
  if (oosCount > 0) parts.push(`${oosCount} OOS`);
  return parts.join(" · ");
}

/** "{n} violation(s)" — the "Where the points come from" rows' sub line. */
export const violationCount = (n: number): string => count(n, "violation", "violations");

/** One row of "Where the points come from": a driver, a truck, a trailer, or a unit of unknown kind. */
export interface PointSource {
  key: string;
  kind: "driver" | "truck" | "trailer" | "unit";
  name: string;
  /** "3 violations", or a not-our unit's dispute note. */
  sub: string;
  points: number;
  /** A unit FMCSA charged to us that isn't ours. */
  notOurs: boolean;
}

/** A unit row's glyph as the server names it; `unit` (a neutral glyph) when it can't tell (BAC-486). */
const unitKind = (unit: TopUnit): PointSource["kind"] => {
  const kind: string = unit.unit?.kind ?? "unit";
  return kind === "truck" || kind === "trailer" ? kind : "unit";
};

/**
 * "Where the points come from" (Figma 6012:85837): the top drivers and units
 * in one list, most points first (a driver before a unit on a tie), `limit`
 * rows.
 */
export function pointSources(summary: ViolationSummary, limit = 5): PointSource[] {
  const drivers: PointSource[] = summary.top_drivers.map((driver) => ({
    key: `driver:${driver.uuid}`,
    kind: "driver",
    name: driver.name ?? "—",
    sub: violationCount(driver.count),
    points: driver.points,
    notOurs: false,
  }));
  const units: PointSource[] = summary.top_units.map((unit, i) => ({
    key: `unit:${unit.unit?.uuid ?? `${unit.label}-${i}`}`,
    kind: unitKind(unit),
    name: unit.label,
    sub: unit.dispute_note ?? violationCount(unit.count),
    points: unit.points,
    notOurs: unit.not_ours,
  }));
  return [...drivers, ...units].sort((a, b) => b.points - a.points).slice(0, limit);
}

/**
 * A "By code" group FMCSA's list doesn't carry: any of its violations answers
 * `code_listed: false` (handoff 18 §1). Absent / `true` on every item = listed.
 */
export const groupCodeNotListed = (items: readonly Pick<ViolationRow, "code_listed">[]): boolean =>
  items.some((item) => item.code_listed === false);
