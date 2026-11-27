"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { tripsGetTripPositions } from "@/shared/api/generated/trips/trips";
import type { TripTrailRead } from "@/shared/api/generated/models";

import { loadsKeys } from "../api/query-keys";

/**
 * Where the truck actually drove (`GET /trips/{uuid}/positions`,
 * `docs/guides/load-map-layers.md`) — the breadcrumb trail plus every stretch it
 * spent confirmed off route.
 *
 * Built from both feeds — the driver's phone and the truck's ELD — and each
 * point says which (`source`); where both report, the phone's points win. ELD
 * points are ~10 minutes apart, so those stretches are drawn but approximate.
 * A trip with no fixes from either is **not** an error: it comes back
 * `fix_count: 0` with empty lists. Only a trip that does not exist 404s.
 *
 * Keyed under the loads root so a re-route's blanket invalidation refreshes the
 * trail alongside the planned line it is drawn against.
 */
export function useTripPositionsQuery(tripUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery<TripTrailRead>({
    queryKey: loadsKeys.tripPositions(scopeKey, tripUuid ?? ""),
    /* The default 2,000-point cap is what the map wants: above it the backend
       strides the trail but always keeps the first and last fix and *every*
       deviation-state transition, so an excursion keeps its shape. Full
       resolution is a `since` window, not a bigger cap. */
    queryFn: () => tripsGetTripPositions(tripUuid!),
    enabled: Boolean(scopeKey && tripUuid),
  });
}
