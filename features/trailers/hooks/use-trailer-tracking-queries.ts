import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  trailersGetTrailerTelematics,
  trailersListTrailerVehicleHistory,
} from "@/shared/api/generated/trailers/trailers";

import { trailersKeys } from "../api/query-keys";

/**
 * Latest telematics snapshot of the trailer (location, gateway, speed,
 * motion…). `odometer` is truck-only and always comes back null here.
 *
 * Unlike `TruckRead`, `TrailerRead` denormalizes none of these fields, so the
 * Main tab's Location & tracking card reads all of them from this snapshot.
 */
export function useTrailerTelematicsQuery(trailerUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: [...trailersKeys.detail(scopeKey, trailerUuid ?? ""), "telematics"],
    queryFn: () => trailersGetTrailerTelematics(trailerUuid!),
    enabled: Boolean(scopeKey && trailerUuid),
  });
}

/**
 * The trailer's current (active) driver assignment, falling back to the most
 * recent one — feeds the Main tab's Assignment card dates and mileages.
 */
export function useTrailerCurrentAssignmentQuery(trailerUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: [...trailersKeys.detail(scopeKey, trailerUuid ?? ""), "vehicle-history", "current"],
    queryFn: () => trailersListTrailerVehicleHistory(trailerUuid!, { limit: 20 }),
    enabled: Boolean(scopeKey && trailerUuid),
    select: (page) => {
      const items = page.items ?? [];
      return items.find((assignment) => assignment.is_active) ?? items[0] ?? null;
    },
  });
}
