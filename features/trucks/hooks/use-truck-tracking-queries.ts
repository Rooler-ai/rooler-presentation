import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  trucksGetTruckTelematics,
  trucksListTruckVehicleHistory,
} from "@/shared/api/generated/trucks/trucks";

import { trucksKeys } from "../api/query-keys";

/** Latest telematics snapshot (odometer, fuel, speed, heading…) of the truck. */
export function useTruckTelematicsQuery(truckUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: [...trucksKeys.detail(scopeKey, truckUuid ?? ""), "telematics"],
    queryFn: () => trucksGetTruckTelematics(truckUuid!),
    enabled: Boolean(scopeKey && truckUuid),
  });
}

/**
 * The truck's current (active) driver assignment, falling back to the most
 * recent one — feeds the Main tab's Assignment card dates and mileages.
 */
export function useTruckCurrentAssignmentQuery(truckUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: [...trucksKeys.detail(scopeKey, truckUuid ?? ""), "vehicle-history", "current"],
    queryFn: () => trucksListTruckVehicleHistory(truckUuid!, { limit: 20 }),
    enabled: Boolean(scopeKey && truckUuid),
    select: (page) => {
      const items = page.items ?? [];
      return items.find((assignment) => assignment.is_active) ?? items[0] ?? null;
    },
  });
}
