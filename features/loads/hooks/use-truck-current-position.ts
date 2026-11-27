"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { trackingPositionsGetCurrentPositions } from "@/shared/api/generated/tracking-positions/tracking-positions";
import type { TruckPositionRead } from "@/shared/api/generated/models";

import { loadsKeys } from "../api/query-keys";

/**
 * Where one truck is right now, as the **backend** resolves it
 * (`GET /tracking/positions/current?truck_uuid=…`) — the page-load position
 * the backend's tracking contract prescribes for a tracking surface (`docs/guides/load-map-layers.md`).
 *
 * Worth its own request rather than reading the trip's embedded truck: the
 * endpoint merges both feeds server-side, honouring the driver's
 * `tracking_source` preference (`auto`, or `phone`/`telematics` pinned) — an
 * arbitration the browser cannot reproduce — and it is the only payload that
 * carries `heading` for a telematics truck. `TripTruck` has coordinates and a
 * speed but no bearing, which is why an ELD-only trip used to draw a
 * directionless dot.
 *
 * A truck nothing has been heard from is **absent** from `items`, not present
 * with nulls: "never heard from" and "parked" are different answers. So an
 * empty response is normal and resolves to `null`, never an error.
 */
export function useTruckCurrentPositionQuery(truckUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery<TruckPositionRead | null>({
    queryKey: loadsKeys.truckPosition(scopeKey, truckUuid ?? ""),
    queryFn: async () => {
      const response = await trackingPositionsGetCurrentPositions({
        truck_uuid: [truckUuid as string],
      });
      /* The filter is a hint, not a guarantee of exactly one row — match on
         the uuid rather than trusting `items[0]` to be the truck we asked
         about. */
      return response.items.find((item) => item.truck_uuid === truckUuid) ?? null;
    },
    enabled: Boolean(scopeKey && truckUuid),
  });
}
