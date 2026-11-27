import { useQuery } from "@tanstack/react-query";
import { addDays, differenceInCalendarDays } from "date-fns";

import { useScopeKey } from "@/shared/tenancy";
import { parseIsoDate, toIsoDate } from "@/shared/lib/format";
import {
  getEmptyLoadedTrend,
  getLoadStatusDistribution,
  getProfitabilityTrend,
} from "../api/overview-trends";
import type { AnalyticsPeriod } from "../model/types";
import { getAnalyticsRange } from "./use-analytics";

/**
 * A period-bucketed trend needs a body: the default "week" selection covers a
 * single pay period, which renders as one bar pair and a floating dot. Widen
 * the requested window backwards to at least ~6 weekly periods — the backend
 * expands to whole periods anyway, and the cards title the effective range
 * they actually got, so the label stays honest.
 */
const MIN_TREND_DAYS = 42;

export const widenTrendRange = (
  range: { rangeStart: string; rangeEnd: string },
  minDays: number = MIN_TREND_DAYS,
) => {
  const start = parseIsoDate(range.rangeStart);
  const end = parseIsoDate(range.rangeEnd);
  if (!start || !end) return range;
  const spanDays = differenceInCalendarDays(end, start) + 1;
  if (spanDays >= minDays) return range;
  return { rangeStart: toIsoDate(addDays(end, -(minDays - 1))), rangeEnd: range.rangeEnd };
};

/**
 * Queries behind the Overview tab's period-bucketed trends. Same conventions
 * as `use-analytics.ts`: scopeKey gates the fetch, the range (both ends) is
 * part of the key, staleTime stays on the 60s query-client default.
 */
function useTrendQueryBits(period: AnalyticsPeriod, { widen = false } = {}) {
  const scopeKey = useScopeKey();
  const baseRange = getAnalyticsRange(period);
  const { rangeStart, rangeEnd } = widen ? widenTrendRange(baseRange) : baseRange;
  return {
    scopeKey,
    rangeStart,
    rangeEnd,
    params: { rangeStart, rangeEnd },
    enabled: Boolean(scopeKey),
  };
}

export function useProfitabilityTrendQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useTrendQueryBits(period, {
    widen: true,
  });
  return useQuery({
    queryKey: ["analytics", "overview-trends", "profitability", scopeKey, rangeStart, rangeEnd],
    queryFn: () => getProfitabilityTrend(params),
    enabled,
  });
}

export function useEmptyLoadedTrendQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useTrendQueryBits(period, {
    widen: true,
  });
  return useQuery({
    queryKey: ["analytics", "overview-trends", "empty-loaded", scopeKey, rangeStart, rangeEnd],
    queryFn: () => getEmptyLoadedTrend(params),
    enabled,
  });
}

export function useLoadStatusDistributionQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useTrendQueryBits(period);
  return useQuery({
    queryKey: [
      "analytics",
      "overview-trends",
      "load-status-distribution",
      scopeKey,
      rangeStart,
      rangeEnd,
    ],
    queryFn: () => getLoadStatusDistribution(params),
    enabled,
  });
}
