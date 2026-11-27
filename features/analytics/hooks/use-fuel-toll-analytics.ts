import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  getFuelByState,
  getFuelSpendSeries,
  getFuelTollTotals,
  getTollSpendSeries,
} from "../api/fuel-toll-analytics";
import { previousRangeParams } from "../api/period";
import type { AnalyticsPeriod, AnalyticsRangeParams } from "../model/types";
import { getAnalyticsRange } from "./use-analytics";

/** Same shape as `use-analytics.ts`'s period plumbing, scoped to this tab. */
function useFuelTollPeriodQuery(period: AnalyticsPeriod) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getAnalyticsRange(period);
  const params: AnalyticsRangeParams = {
    rangeStart,
    rangeEnd,
  };
  return {
    scopeKey,
    rangeStart,
    rangeEnd,
    params,
    enabled: Boolean(scopeKey),
  };
}

export function useFuelSpendSeriesQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useFuelTollPeriodQuery(period);
  return useQuery({
    queryKey: ["analytics", "fuel-toll", scopeKey, "fuel-spend", rangeStart, rangeEnd],
    queryFn: () => getFuelSpendSeries(params),
    enabled,
  });
}

export function useTollSpendSeriesQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useFuelTollPeriodQuery(period);
  return useQuery({
    queryKey: ["analytics", "fuel-toll", scopeKey, "toll-spend", rangeStart, rangeEnd],
    queryFn: () => getTollSpendSeries(params),
    enabled,
  });
}

export function useFuelByStateQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useFuelTollPeriodQuery(period);
  return useQuery({
    queryKey: ["analytics", "fuel-toll", scopeKey, "fuel-by-state", rangeStart, rangeEnd],
    queryFn: () => getFuelByState(params),
    enabled,
  });
}

/**
 * Totals for the PRECEDING period of the same shape — the KPI cards' "vs
 * last …" baseline. Current-period totals are summed from the series queries
 * (same cache the charts read), so this is the only extra fetch.
 */
export function useFuelTollPrevTotalsQuery(period: AnalyticsPeriod) {
  const { scopeKey, params, enabled } = useFuelTollPeriodQuery(period);
  const prev = previousRangeParams(params);
  return useQuery({
    queryKey: ["analytics", "fuel-toll", scopeKey, "totals", prev.rangeStart, prev.rangeEnd],
    queryFn: () => getFuelTollTotals(prev),
    enabled,
  });
}
