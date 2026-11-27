import { useQuery } from "@tanstack/react-query";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import { useScopeKey } from "@/shared/tenancy";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { analyticsDriverSafetySummaryQueryConfig } from "@/shared/api/generated/analytics/analytics";

import { previousRangeParams } from "../api/period";
import {
  getDriverSafetyPage,
  getSafetyCostByMonth,
  getSafetySummary,
  getVehicleSafetyCards,
  type SafetySummary,
  type SafetyVehicleType,
} from "../api/safety-analytics";
import type { AnalyticsPeriod } from "../model/types";
import { getAnalyticsRange } from "./use-analytics";
import { widenTrendRange } from "./use-overview-trends";

/** The per-driver list's page size — the backend clamps at 200. */
const DRIVER_SAFETY_PAGE_SIZE = 50;

export interface SafetySummaryWithPrev {
  current: SafetySummary;
  previous: SafetySummary | null;
}

/**
 * The period's safety summary with the one before it — the same previous
 * range every "vs" figure on the dashboard uses (`previousRangeParams`).
 */
export function useSafetySummaryWithPrevQuery(period: AnalyticsPeriod) {
  const scopeKey = useScopeKey();
  const params = getAnalyticsRange(period);
  const prev = previousRangeParams(params);
  return useQuery({
    queryKey: [
      "analytics",
      scopeKey ?? "none",
      "safety-summary-with-prev",
      params.rangeStart,
      params.rangeEnd,
    ],
    queryFn: async (): Promise<SafetySummaryWithPrev> => {
      const [current, previous] = await Promise.all([
        getSafetySummary(params),
        getSafetySummary(prev).catch(() => null),
      ]);
      return { current, previous };
    },
    enabled: Boolean(scopeKey),
  });
}

export const useDriverSafetyQueryConfig = () =>
  useQueryConfig("analytics-driver-safety-summary", () =>
    analyticsDriverSafetySummaryQueryConfig(),
  );

export interface DriverSafetyListParams {
  search?: string;
  filters?: string;
  sort?: string;
  includeEmpty?: boolean;
}

/** The per-driver safety list, paged as the grid scrolls. */
export function useInfiniteDriverSafetyQuery(
  period: AnalyticsPeriod,
  params: DriverSafetyListParams,
) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getAnalyticsRange(period);
  return useInfiniteListQuery({
    queryKey: [
      "analytics",
      scopeKey ?? "none",
      "driver-safety-summary",
      rangeStart,
      rangeEnd,
      params,
    ],
    queryFn: (page) =>
      getDriverSafetyPage({
        rangeStart,
        rangeEnd,
        page,
        limit: DRIVER_SAFETY_PAGE_SIZE,
        ...params,
      }),
    enabled: Boolean(scopeKey),
  });
}

/** A monthly-bucketed chart wants ~6 months of body, same idea as the trends. */
const MIN_SAFETY_MONTHS_DAYS = 182;

export function useSafetyCostByMonthQuery(period: AnalyticsPeriod) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = widenTrendRange(
    getAnalyticsRange(period),
    MIN_SAFETY_MONTHS_DAYS,
  );
  return useQuery({
    queryKey: ["analytics", scopeKey ?? "none", "safety-cost-by-month", rangeStart, rangeEnd],
    queryFn: () => getSafetyCostByMonth({ rangeStart, rangeEnd }),
    enabled: Boolean(scopeKey),
  });
}

/** One unit's claims balance and inspections for the period — nothing until a unit is picked. */
export function useVehicleSafetyCardsQuery(
  period: AnalyticsPeriod,
  vehicleType: SafetyVehicleType,
  vehicleId: string | null,
) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getAnalyticsRange(period);
  return useQuery({
    queryKey: [
      "analytics",
      scopeKey ?? "none",
      "vehicle-safety-cards",
      vehicleType,
      vehicleId,
      rangeStart,
      rangeEnd,
    ],
    queryFn: () =>
      getVehicleSafetyCards({ rangeStart, rangeEnd, vehicleType, vehicleId: vehicleId! }),
    enabled: Boolean(scopeKey) && Boolean(vehicleId),
  });
}
