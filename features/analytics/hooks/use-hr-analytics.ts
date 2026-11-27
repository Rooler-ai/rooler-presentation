"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import {
  getDriverPayComparison,
  type DriverPayComparisonParams,
  type PayRateType,
} from "../api/driver-pay-comparison";
import { getDriverTerminations } from "../api/driver-terminations";
import { analyticsKeys } from "../api/query-keys";
import { getAnalyticsRange } from "./use-analytics";
import type { AnalyticsPeriod, AnalyticsRangeParams } from "../model/types";

/** Shared range + tenant gate for the HR tab's workforce reports. */
function useHrRange(period: AnalyticsPeriod) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getAnalyticsRange(period);
  const params: AnalyticsRangeParams = { rangeStart, rangeEnd };
  return { scopeKey, rangeStart, rangeEnd, params, enabled: Boolean(scopeKey) };
}

export function useDriverTerminationsQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useHrRange(period);
  return useQuery({
    queryKey: analyticsKeys.driverTerminations(scopeKey, rangeStart, rangeEnd),
    queryFn: () => getDriverTerminations(params),
    enabled,
  });
}

export interface PayComparisonFilters {
  driverUuids?: string[];
  rateType?: PayRateType;
}

export function useDriverPayComparisonQuery(
  period: AnalyticsPeriod,
  filters: PayComparisonFilters = {},
) {
  const { scopeKey, rangeStart, rangeEnd, params, enabled } = useHrRange(period);
  const queryParams: DriverPayComparisonParams = { ...params, ...filters };
  return useQuery({
    queryKey: analyticsKeys.driverPayComparison(scopeKey, rangeStart, rangeEnd, filters),
    queryFn: () => getDriverPayComparison(queryParams),
    enabled,
  });
}
