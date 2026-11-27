import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { analyticsVehicleClaimsBalanceEndpoint } from "@/shared/api/generated/analytics/analytics";
import type {
  AnalyticsVehicleClaimsBalanceEndpointVehicleType,
  VehicleClaimsBalanceRow,
} from "@/shared/api/generated/models";

import { claimsKeys } from "../api/query-keys";

/**
 * Claims-balance snapshot for one vehicle
 * (`GET /analytics/vehicle-claims-balance`) — a single aggregate object, not
 * a one-row array.
 *
 * Deliberately sent without a date window: the endpoint reads as a running
 * "as of now" balance, and the detail-page strip shows current figures, not a
 * period aggregate — so there is no previous window and no trend to compute.
 */
export const useVehicleClaimsBalanceQuery = (
  vehicleType: AnalyticsVehicleClaimsBalanceEndpointVehicleType,
  vehicleUuid: string,
) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: claimsKeys.sub(scopeKey, "vehicle-balance", vehicleType, vehicleUuid),
    queryFn: (): Promise<VehicleClaimsBalanceRow> =>
      analyticsVehicleClaimsBalanceEndpoint({
        vehicle_type: vehicleType,
        vehicle_id: vehicleUuid,
      }),
    enabled: Boolean(scopeKey && vehicleUuid),
  });
};
