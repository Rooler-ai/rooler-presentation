import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import { parseIsoDate, toIsoDate } from "@/shared/lib/format";
import { analyticsAdapter } from "../api/analytics-adapter";
import { isRangeToDate, previousRangeParams } from "../api/period";
import { analyticsKeys } from "../api/query-keys";
import { kpiByCompany, kpiSnapshot } from "../lib/kpi-snapshot";
import { reportFailure } from "../lib/report-failure";
import type {
  AnalyticsPeriod,
  AnalyticsRangeParams,
  MarketVolumeSide,
  OperationsSnapshot,
  PeriodKpis,
} from "../model/types";

/** Selected period → its ISO bounds. */
export function getAnalyticsRange(period: AnalyticsPeriod): {
  rangeStart: string;
  rangeEnd: string;
} {
  return { rangeStart: toIsoDate(period.start), rangeEnd: toIsoDate(period.end) };
}

/** "Jul 27 – Aug 2, 2026" / "Jul 3 – Aug 10, 2026". */
export function formatAnalyticsPeriodLabel(period: AnalyticsPeriod): string {
  const { start, end } = period;
  const startFmt = start.getFullYear() === end.getFullYear() ? "MMM d" : "MMM d, yyyy";
  return `${format(start, startFmt)} – ${format(end, "MMM d, yyyy")}`;
}

/** `true` while the picked period runs past today — its figures are "to date". */
export function isPeriodToDate(period: AnalyticsPeriod): boolean {
  return isRangeToDate(getAnalyticsRange(period));
}

/**
 * The period every "vs previous period" figure compares against: the same
 * elapsed length, immediately before (`previousRangeParams`). Shown to the
 * reader so "vs previous period" is never a guess.
 */
export function previousAnalyticsPeriod(period: AnalyticsPeriod): AnalyticsPeriod {
  const prev = previousRangeParams(getAnalyticsRange(period));
  const start = parseIsoDate(prev.rangeStart);
  const end = parseIsoDate(prev.rangeEnd);
  return start && end ? { start, end } : period;
}

/** "Oct 26 – 30" / "Oct 26 – Nov 1" / "Dec 29, 2025 – Jan 4" — the short form a caption affords. */
export function formatCompactPeriodLabel(period: AnalyticsPeriod): string {
  const { start, end } = period;
  const thisYear = new Date().getFullYear();
  const startYear = start.getFullYear() === thisYear ? "" : ", yyyy";
  const endYear = end.getFullYear() === thisYear ? "" : ", yyyy";
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `${format(start, "MMM d")} – ${format(end, `d${endYear}`)}`;
  }
  return `${format(start, `MMM d${startYear}`)} – ${format(end, `MMM d${endYear}`)}`;
}

/** The caption under every trend figure: "vs Oct 26 – 30" — the actual days compared. */
export function periodTrendCaption(period: AnalyticsPeriod): string {
  return `vs ${formatCompactPeriodLabel(previousAnalyticsPeriod(period))}`;
}

function useAnalyticsPeriodQuery(period: AnalyticsPeriod) {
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

/** One summary fetch per range — current and previous period each get their own cache entry. */
function useDispatchTotalsQuery(
  scopeKey: ScopeKey,
  params: AnalyticsRangeParams,
  enabled: boolean,
) {
  return useQuery({
    queryKey: analyticsKeys.dispatchTotals(scopeKey, params.rangeStart, params.rangeEnd),
    queryFn: () => analyticsAdapter.getDispatchTotals(params),
    enabled,
  });
}

/**
 * One loads-funnel fetch per range. The KPI row (loads count, current AND
 * previous period) and `useLoadsByStatusQuery` all mount this same key, so
 * the endpoint is requested once per range instead of once per widget.
 */
function useOperationsSnapshotQuery(
  scopeKey: ScopeKey,
  params: AnalyticsRangeParams,
  enabled: boolean,
) {
  return useQuery({
    queryKey: analyticsKeys.operations(scopeKey, params.rangeStart, params.rangeEnd),
    queryFn: () => analyticsAdapter.getOperationsSnapshot(params),
    enabled,
  });
}

export function usePeriodKpisQuery(period: AnalyticsPeriod): {
  data: PeriodKpis | undefined;
  isPending: boolean;
  /** One of the four requests failed — `data` cannot be assembled without it. */
  isError: boolean;
  /** The first failure, for the card's message (a 403 reads differently). */
  error: unknown;
  /** Re-requests the failed ones only; the ones that answered keep their cache. */
  refetch: () => void;
} {
  const { scopeKey, params, enabled } = useAnalyticsPeriodQuery(period);
  const prevParams = previousRangeParams(params);
  const totals = useDispatchTotalsQuery(scopeKey, params, enabled);
  const prevTotals = useDispatchTotalsQuery(scopeKey, prevParams, enabled);
  const operations = useOperationsSnapshotQuery(scopeKey, params, enabled);
  const prevOperations = useOperationsSnapshotQuery(scopeKey, prevParams, enabled);

  const data = useMemo<PeriodKpis | undefined>(() => {
    if (!totals.data || !prevTotals.data || !operations.data || !prevOperations.data) {
      return undefined;
    }
    return {
      ...kpiSnapshot(totals.data, operations.data),
      prev: kpiSnapshot(prevTotals.data, prevOperations.data),
      byCompany: kpiByCompany(totals.data.byCompany, operations.data.byCompany),
    };
  }, [totals.data, prevTotals.data, operations.data, prevOperations.data]);

  const queries = [totals, prevTotals, operations, prevOperations];
  const failure = reportFailure(queries);

  return {
    data,
    isPending: queries.some((query) => query.isPending),
    isError: failure !== null,
    error: failure?.error ?? null,
    refetch: () => failure?.retry(),
  };
}

export function useRevenueSeriesQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useAnalyticsPeriodQuery(period);
  return useQuery({
    queryKey: analyticsKeys.revenueSeries(scopeKey, rangeStart, rangeEnd),
    queryFn: () => analyticsAdapter.getRevenueSeries(params),
    enabled,
  });
}

/**
 * The loads funnel (statuses + the per-company split). Rides the KPI row's
 * operations cache entry — no extra request (see the key's doc).
 */
export function useLoadsByStatusQuery(period: AnalyticsPeriod) {
  const { scopeKey, params, enabled } = useAnalyticsPeriodQuery(period);
  return useQuery({
    queryKey: analyticsKeys.operations(scopeKey, params.rangeStart, params.rangeEnd),
    queryFn: (): Promise<OperationsSnapshot> => analyticsAdapter.getOperationsSnapshot(params),
    enabled,
  });
}

export function useTopDriversQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useAnalyticsPeriodQuery(period);
  return useQuery({
    queryKey: analyticsKeys.topDrivers(scopeKey, rangeStart, rangeEnd),
    queryFn: () => analyticsAdapter.getTopDrivers(params),
    enabled,
  });
}

export function useStateVolumesQuery(period: AnalyticsPeriod, side: MarketVolumeSide) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useAnalyticsPeriodQuery(period);
  return useQuery({
    queryKey: analyticsKeys.stateVolumes(scopeKey, rangeStart, rangeEnd, side),
    queryFn: () => analyticsAdapter.getStateVolumes(params, side),
    enabled,
  });
}

export function useDispatcherPerformanceQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useAnalyticsPeriodQuery(period);
  return useQuery({
    queryKey: analyticsKeys.dispatcherPerformance(scopeKey, rangeStart, rangeEnd),
    queryFn: () => analyticsAdapter.getDispatcherPerformance(params),
    enabled,
  });
}

export function useUtilizationGapsQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useAnalyticsPeriodQuery(period);
  return useQuery({
    queryKey: analyticsKeys.utilizationGaps(scopeKey, rangeStart, rangeEnd),
    queryFn: () => analyticsAdapter.getUtilizationGapReasons(params),
    enabled,
  });
}

export function useTopCustomersQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useAnalyticsPeriodQuery(period);
  return useQuery({
    queryKey: analyticsKeys.topCustomers(scopeKey, rangeStart, rangeEnd),
    queryFn: () => analyticsAdapter.getTopCustomers(params),
    enabled,
  });
}
