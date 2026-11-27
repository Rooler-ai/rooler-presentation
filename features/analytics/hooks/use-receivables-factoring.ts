import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  getCustomerRevenueShare,
  getFactoringReserveTotals,
  getFactoringSummaryByBroker,
} from "../api/receivables-factoring";
import type { AnalyticsPeriod } from "../model/types";
import { getAnalyticsRange } from "./use-analytics";

/**
 * Shared scaffolding of the Customers & Factoring queries — mirrors
 * `use-analytics.ts`: scopeKey gate + period → range params. Keys live under
 * the same `["analytics", …]` root so a whole-slice invalidation reaches
 * these datasets too.
 */
function useFactoringPeriodQuery(period: AnalyticsPeriod, dataset: string) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getAnalyticsRange(period);
  return {
    queryKey: [
      "analytics",
      "receivables-factoring",
      scopeKey ?? "none",
      dataset,
      rangeStart,
      rangeEnd,
    ] as const,
    params: {
      rangeStart,
      rangeEnd,
    },
    enabled: Boolean(scopeKey),
  };
}

export function useCustomerRevenueShareQuery(period: AnalyticsPeriod) {
  const { queryKey, params, enabled } = useFactoringPeriodQuery(period, "customer-revenue-share");
  return useQuery({
    queryKey,
    queryFn: () => getCustomerRevenueShare(params),
    enabled,
  });
}

export function useFactoringReserveQuery(period: AnalyticsPeriod) {
  const { queryKey, params, enabled } = useFactoringPeriodQuery(period, "reserve-balance");
  return useQuery({
    queryKey,
    queryFn: () => getFactoringReserveTotals(params),
    enabled,
  });
}

export function useFactoringByBrokerQuery(period: AnalyticsPeriod) {
  const { queryKey, params, enabled } = useFactoringPeriodQuery(period, "summary-by-broker");
  return useQuery({
    queryKey,
    queryFn: () => getFactoringSummaryByBroker(params),
    enabled,
  });
}
