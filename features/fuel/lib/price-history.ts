/**
 * Pure helpers for the fuel-stop price-history chart (Statistics Fuel).
 *
 * The API returns every recorded observation for the requested day range;
 * the chart shows one bar per day, so multiple same-day observations
 * collapse to the latest one. All day math is UTC — the endpoint's
 * `start_date`/`end_date` are whole UTC days.
 */
import type { FuelPriceRead } from "@/shared/api/generated/models";

export interface PriceHistoryMonth {
  year: number;
  /** 1–12 */
  month: number;
}

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function currentPriceMonth(now: Date = new Date()): PriceHistoryMonth {
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
}

export function shiftMonth(value: PriceHistoryMonth, delta: number): PriceHistoryMonth {
  const zeroBased = value.year * 12 + (value.month - 1) + delta;
  return { year: Math.floor(zeroBased / 12), month: (((zeroBased % 12) + 12) % 12) + 1 };
}

export function isAtOrAfterMonth(value: PriceHistoryMonth, limit: PriceHistoryMonth): boolean {
  return value.year * 12 + value.month >= limit.year * 12 + limit.month;
}

/** `start_date`/`end_date` for the endpoint — first and last day of the month, inclusive. */
export function monthBounds(value: PriceHistoryMonth): { startDate: string; endDate: string } {
  const mm = String(value.month).padStart(2, "0");
  // Day 0 of the next month = the last day of this one.
  const lastDay = new Date(Date.UTC(value.year, value.month, 0)).getUTCDate();
  return {
    startDate: `${value.year}-${mm}-01`,
    endDate: `${value.year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

/** The month-picker pill label, e.g. "2026 - Jan" (Figma 3541:62188). */
export function formatMonthLabel(value: PriceHistoryMonth): string {
  return `${value.year} - ${MONTH_LABELS[value.month - 1] ?? value.month}`;
}

export interface PriceHistoryBar {
  /** X label, e.g. "Jan 2" */
  label: string;
  /** $/gal, parsed from the API's decimal string */
  cpg: number;
  /** ISO timestamp of the observation the bar shows */
  recordedAt: string;
}

/**
 * One bar per UTC day, latest observation of the day wins, ordered oldest →
 * newest. Unparseable prices/dates are skipped rather than charted as 0.
 */
export function buildDailyPriceBars(items: FuelPriceRead[]): PriceHistoryBar[] {
  const byDay = new Map<string, { bar: PriceHistoryBar; recordedMs: number }>();

  for (const item of items) {
    const recordedMs = Date.parse(item.created_at);
    const cpg = Number.parseFloat(item.cpg);
    if (Number.isNaN(recordedMs) || !Number.isFinite(cpg)) continue;

    const day = item.created_at.slice(0, 10);
    const existing = byDay.get(day);
    if (existing && existing.recordedMs >= recordedMs) continue;

    const date = new Date(recordedMs);
    byDay.set(day, {
      recordedMs,
      bar: {
        label: `${MONTH_LABELS[date.getUTCMonth()]} ${date.getUTCDate()}`,
        cpg,
        recordedAt: item.created_at,
      },
    });
  }

  return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, entry]) => entry.bar);
}
