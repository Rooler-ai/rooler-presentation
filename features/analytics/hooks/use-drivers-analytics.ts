import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { getDriverPnlSummary, getDriverRolePerformance } from "../api/drivers-analytics";
import type { AnalyticsPeriod } from "../model/types";
import { getAnalyticsRange } from "./use-analytics";

/** Shared period → request/key plumbing of the Drivers-tab queries. */
function useDriversAnalyticsParams(period: AnalyticsPeriod) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getAnalyticsRange(period);
  return {
    scopeKey,
    rangeStart,
    rangeEnd,
    params: { rangeStart, rangeEnd },
    enabled: Boolean(scopeKey),
  };
}

export function useDriverPnlSummaryQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useDriversAnalyticsParams(period);
  return useQuery({
    // Mirrors analyticsKeys' shape: ["analytics", scopeKey, dataset, start, end].
    queryKey: ["analytics", scopeKey ?? "none", "driver-pnl-summary", rangeStart, rangeEnd],
    queryFn: () => getDriverPnlSummary(params),
    enabled,
  });
}

export function useDriverRolePerformanceQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useDriversAnalyticsParams(period);
  return useQuery({
    queryKey: ["analytics", scopeKey ?? "none", "driver-role-performance", rangeStart, rangeEnd],
    queryFn: () => getDriverRolePerformance(params),
    enabled,
  });
}
