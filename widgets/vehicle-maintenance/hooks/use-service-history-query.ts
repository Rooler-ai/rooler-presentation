"use client";

import { useMemo } from "react";
import { toIsoDate } from "@/shared/lib/format";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { maintenanceAnalyticsKeys } from "@/shared/api/vehicle-service-keys";
import { fleetMaintenanceAnalyticsGetVehicleMaintenanceAnalytics } from "@/shared/api/generated/fleet-maintenance-analytics/fleet-maintenance-analytics";

import { toServiceHistoryEntries } from "../model/service-history";

/**
 * How far back the rail looks. The endpoint demands a range and the design has
 * no period picker, so a rolling year is the read — long enough to cover an
 * annual DOT cycle, short enough not to drain a whole fleet's lifetime.
 */
const WINDOW_MONTHS = 12;

/**
 * One vehicle's work-order and maintenance-completion history, mapped into the
 * "Service & repair history" rail's cards. `GET /fleet/maintenance-analytics`.
 *
 * The window is computed per render rather than at module scope so a tab left
 * open across midnight doesn't keep yesterday's range.
 */
export function useServiceHistoryQuery(vehicle: "truck" | "trailer", vehicleUuid: string) {
  const scopeKey = useScopeKey();

  const range = useMemo(() => {
    const end = new Date();
    const start = new Date(end);
    start.setMonth(start.getMonth() - WINDOW_MONTHS);
    return { start_date: toIsoDate(start), end_date: toIsoDate(end) };
  }, []);

  const query = useQuery({
    queryKey: [...maintenanceAnalyticsKeys.vehicle(scopeKey, vehicle, vehicleUuid), range],
    queryFn: () =>
      fleetMaintenanceAnalyticsGetVehicleMaintenanceAnalytics({
        vehicle_type: vehicle,
        vehicle_id: vehicleUuid,
        ...range,
      }),
    enabled: Boolean(vehicleUuid),
  });

  return {
    ...query,
    entries: useMemo(() => toServiceHistoryEntries(query.data), [query.data]),
  };
}
