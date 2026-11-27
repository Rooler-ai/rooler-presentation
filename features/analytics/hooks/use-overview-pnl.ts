import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  getCompanyPnlSummary,
  getFleetTruckPnl,
  getTruckPeriodComparison,
  getUnassignedCompanyCharges,
  getUnassignedExpenses,
} from "../api/overview-pnl";
import type { CompanyPnlSummary } from "../api/overview-pnl";
import { previousRangeParams } from "../api/period";
import { analyticsKeys } from "../api/query-keys";
import type { AnalyticsPeriod } from "../model/types";
import { getAnalyticsRange } from "./use-analytics";

/** Shared plumbing of the P&L section queries: tenant guard + period bounds. */
function usePnlRange(period: AnalyticsPeriod) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getAnalyticsRange(period);
  return {
    scopeKey,
    rangeStart,
    rangeEnd,
    filters: { rangeStart, rangeEnd },
    enabled: Boolean(scopeKey),
  };
}

export function useCompanyPnlSummaryQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, filters, enabled } = usePnlRange(period);
  return useQuery({
    queryKey: analyticsKeys.sub(scopeKey, "overview-pnl-summary", rangeStart, rangeEnd),
    queryFn: () => getCompanyPnlSummary(filters),
    enabled,
  });
}

export interface CompanyPnlSummaryWithPrev {
  current: CompanyPnlSummary | null;
  /** Same summary for the preceding period — feeds the hero's "vs last …" trends. */
  previous: CompanyPnlSummary | null;
}

/**
 * The hero's current + previous-period P&L summary in one query, the same
 * previous-range shape `usePeriodKpisQuery` uses (`previousRangeParams`).
 */
export function useCompanyPnlSummaryWithPrevQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, filters, enabled } = usePnlRange(period);
  const prev = previousRangeParams({
    rangeStart,
    rangeEnd,
  });
  return useQuery({
    queryKey: analyticsKeys.sub(scopeKey, "overview-pnl-summary-with-prev", rangeStart, rangeEnd),
    queryFn: async (): Promise<CompanyPnlSummaryWithPrev> => {
      const [current, previous] = await Promise.all([
        getCompanyPnlSummary(filters),
        getCompanyPnlSummary({ rangeStart: prev.rangeStart, rangeEnd: prev.rangeEnd }),
      ]);
      return { current, previous };
    },
    enabled,
  });
}

export function useFleetTruckPnlQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, filters, enabled } = usePnlRange(period);
  return useQuery({
    queryKey: analyticsKeys.sub(scopeKey, "overview-fleet-truck-pnl", rangeStart, rangeEnd),
    queryFn: () => getFleetTruckPnl(filters),
    enabled,
  });
}

export function useUnassignedExpensesQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, filters, enabled } = usePnlRange(period);
  return useQuery({
    queryKey: analyticsKeys.sub(scopeKey, "overview-unassigned-expenses", rangeStart, rangeEnd),
    queryFn: () => getUnassignedExpenses(filters),
    enabled,
  });
}

export function useUnassignedCompanyChargesQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, filters, enabled } = usePnlRange(period);
  return useQuery({
    queryKey: analyticsKeys.sub(scopeKey, "overview-unassigned-charges", rangeStart, rangeEnd),
    queryFn: () => getUnassignedCompanyCharges(filters),
    enabled,
  });
}

export function useTruckPeriodComparisonQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, filters, enabled } = usePnlRange(period);
  return useQuery({
    queryKey: analyticsKeys.sub(scopeKey, "overview-truck-period-comparison", rangeStart, rangeEnd),
    queryFn: () => getTruckPeriodComparison(filters),
    enabled,
  });
}
