"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { trucksListTruckServiceHistoryEndpoint } from "@/shared/api/generated/trucks/trucks";
import { serviceHistoryKeys } from "@/shared/api/vehicle-service-keys";

import type { ServiceHistoryEntry } from "../model/vehicle-maintenance-mocks";

/**
 * The truck's full service & repair history (BAC-313,
 * `GET /trucks/{uuid}/service-history`, newest first, not paginated) mapped
 * onto the rail's cards — unlike the trailer's analytics-derived history,
 * these rows carry the shop, its coordinates (map pins) and the
 * check-in/check-out window. A visit is a work order; a maintenance
 * completion without one still gets a card but no shop/cost/window.
 */
export function useTruckServiceHistoryQuery(truckUuid: string) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: serviceHistoryKeys.truck(scopeKey, truckUuid),
    queryFn: async (): Promise<ServiceHistoryEntry[]> => {
      const rows = await trucksListTruckServiceHistoryEndpoint(truckUuid);
      return rows.map((row) => ({
        id: row.uuid,
        title: row.title ?? "Service visit",
        cost: row.cost ?? null,
        location: row.location_name ?? undefined,
        coordinates:
          row.latitude != null && row.longitude != null
            ? ([row.longitude, row.latitude] as [number, number])
            : undefined,
        // `occurred_at` backs a record-only completion, which has no window
        // (typed nullable, but the endpoint always sets it).
        checkIn: row.checked_in_at ?? row.occurred_at ?? "",
        checkOut: row.checked_out_at ?? null,
      }));
    },
    enabled: Boolean(truckUuid),
  });

  return { ...query, entries: query.data ?? [] };
}
