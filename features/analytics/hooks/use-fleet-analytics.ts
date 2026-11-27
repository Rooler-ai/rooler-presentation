import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { getFleetUtilization, getMaintenanceCostByTruck } from "../api/fleet-analytics";
import type { AnalyticsPeriod } from "../model/types";
import { getAnalyticsRange } from "./use-analytics";

/** Shared plumbing of the Fleet tab queries — mirrors `useAnalyticsPeriodQuery`. */
function useFleetPeriodQuery(period: AnalyticsPeriod) {
  const scopeKey = useScopeKey();
  const { rangeStart, rangeEnd } = getAnalyticsRange(period);
  return {
    scopeKey,
    rangeStart,
    rangeEnd,
    enabled: Boolean(scopeKey),
  };
}

export function useFleetUtilizationQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, enabled } = useFleetPeriodQuery(period);
  return useQuery({
    queryKey: ["analytics", "fleet-utilization", scopeKey, rangeStart, rangeEnd],
    queryFn: () => getFleetUtilization({ rangeStart, rangeEnd }),
    enabled,
  });
}

export function useMaintenanceCostByTruckQuery(period: AnalyticsPeriod) {
  const { scopeKey, rangeStart, rangeEnd, enabled } = useFleetPeriodQuery(period);
  return useQuery({
    queryKey: ["analytics", "fleet-maintenance-cost", scopeKey, rangeStart, rangeEnd],
    queryFn: () => getMaintenanceCostByTruck({ rangeStart, rangeEnd }),
    enabled,
  });
}
