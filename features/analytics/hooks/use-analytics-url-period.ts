"use client";

import { parseUrlDateRange, useUrlDateRange } from "@/shared/hooks";

import { defaultAnalyticsPeriod } from "../lib/period-presets";
import type { AnalyticsPeriod } from "../model/types";

export const PERIOD_FROM_PARAM = "from";
export const PERIOD_TO_PARAM = "to";

/** `?from=yyyy-mm-dd&to=yyyy-mm-dd` → a period; `null` unless both parse. */
export const parseUrlPeriod = (from: string | null, to: string | null): AnalyticsPeriod | null =>
  parseUrlDateRange(from, to);

/**
 * The dashboard's period lives in the URL (`?from=&to=`), beside `?tab=`:
 * a reload keeps it, and a link to "October, Receivables" can be sent to a
 * colleague. No params = this calendar week. Writes replace history — paging
 * through weeks must not bury the page the reader came from under a stack of
 * back entries.
 */
export function useAnalyticsUrlPeriod(): [AnalyticsPeriod, (next: AnalyticsPeriod) => void] {
  const [period, setPeriod] = useUrlDateRange<AnalyticsPeriod>(defaultAnalyticsPeriod, {
    fromKey: PERIOD_FROM_PARAM,
    toKey: PERIOD_TO_PARAM,
  });
  return [period, setPeriod];
}
