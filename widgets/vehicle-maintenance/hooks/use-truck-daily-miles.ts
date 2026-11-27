"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { analyticsTruckDailyMilesEndpoint } from "@/shared/api/generated/analytics/analytics";
import { monthWindows } from "@/shared/lib/analytics-windows";

/**
 * The truck's miles-per-day series for the Maintenance chart (BAC-306) —
 * `GET /analytics/truck-daily-miles` over the current month. The backend
 * returns a continuous series (zero-mile days included, no x-axis gaps);
 * a zero-mile day is a real `0`, never omitted.
 *
 * Truck-only: trailers have no daily-miles endpoint and show a notice instead
 * of the chart.
 */
export function useTruckDailyMilesQuery(truckUuid: string, enabled: boolean) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: ["trucks", scopeKey, "analytics", truckUuid, "daily-miles"] as const,
    queryFn: () =>
      analyticsTruckDailyMilesEndpoint({ truck_id: truckUuid, ...monthWindows().current }),
    enabled: Boolean(truckUuid && enabled),
  });
}
