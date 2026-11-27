import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { analyticsVehicleInspectionSummaryEndpoint } from "@/shared/api/generated/analytics/analytics";
import type {
  AnalyticsVehicleInspectionSummaryEndpointVehicleType,
  VehicleInspectionSummaryRow,
} from "@/shared/api/generated/models";
import { monthWindows } from "@/shared/lib/analytics-windows";

import { inspectionsKeys } from "../api/query-keys";

/**
 * Current-month inspection KPI aggregates for one vehicle
 * (`GET /analytics/vehicle-inspection-summary`) — a single aggregate object,
 * not a one-row array.
 *
 * One window suffices — unlike the driver analytics pair, the row itself
 * carries `prev_period_count`, so the "vs last month" caption needs no second
 * call.
 */
export const useVehicleInspectionSummaryQuery = (
  vehicleType: AnalyticsVehicleInspectionSummaryEndpointVehicleType,
  vehicleUuid: string | undefined,
) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: inspectionsKeys.sub(scopeKey, "summary", vehicleType, vehicleUuid),
    queryFn: (): Promise<VehicleInspectionSummaryRow> =>
      analyticsVehicleInspectionSummaryEndpoint({
        ...monthWindows().current,
        vehicle_type: vehicleType,
        vehicle_id: vehicleUuid as string,
      }),
    enabled: Boolean(scopeKey && vehicleUuid),
  });
};
