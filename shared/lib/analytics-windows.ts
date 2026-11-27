import { endOfMonth, startOfMonth, startOfWeek, subMonths, subWeeks } from "date-fns";

import { toIsoDate } from "./format";

/** The `{start_date, end_date}` pair every `/analytics/driver-*` filter takes. */
export interface AnalyticsWindow {
  start_date: string;
  end_date: string;
}

/**
 * Cards read the current calendar month; "vs last month" captions compare to
 * the previous one. Shared by the driver detail Main/HR/Fuel/Fleet consumers
 * so their windows never drift apart.
 */
export const monthWindows = (): { current: AnalyticsWindow; previous: AnalyticsWindow } => {
  const now = new Date();
  const previous = subMonths(now, 1);
  return {
    current: {
      start_date: toIsoDate(startOfMonth(now)),
      end_date: toIsoDate(endOfMonth(now)),
    },
    previous: {
      start_date: toIsoDate(startOfMonth(previous)),
      end_date: toIsoDate(endOfMonth(previous)),
    },
  };
};

/** Trailing N-week window (Monday starts) for the weekly series charts. */
export const trailingWeeksWindow = (weeks: number): AnalyticsWindow => {
  const now = new Date();
  return {
    start_date: toIsoDate(startOfWeek(subWeeks(now, weeks - 1), { weekStartsOn: 1 })),
    end_date: toIsoDate(now),
  };
};

/** Percent change between two windows of one metric; null when unknowable. */
export const trendPct = (
  current: number | null | undefined,
  previous: number | null | undefined,
): number | null => {
  if (current == null || previous == null || previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
};

/** Both windows in one cache entry so a card and its trend never disagree. */
export interface WindowedRows<T> {
  current: T | null;
  previous: T | null;
}

/**
 * Month-over-month caption for a `StatTrendCard` — "Up 8% vs last month" /
 * "Same as last month" / muted "No data" when either window is empty. Shared
 * by the driver Fuel and truck Fuel & Toll KPI strips.
 */
export const monthTrend = (
  current: number | null | undefined,
  previous: number | null | undefined,
): {
  label: string;
  direction: "up" | "down" | "none";
  tone: "positive" | "negative" | "muted";
} => {
  const pct = trendPct(current, previous);
  if (pct == null) {
    return { label: "No data for last month", direction: "none", tone: "muted" };
  }
  if (pct === 0) return { label: "Same as last month", direction: "none", tone: "muted" };
  return {
    label: `${pct > 0 ? "Up" : "Down"} ${Math.abs(pct)}% vs last month`,
    direction: pct > 0 ? "up" : "down",
    tone: pct > 0 ? "positive" : "negative",
  };
};
