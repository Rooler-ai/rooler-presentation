"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { tripsGetTripSavedRoute } from "@/shared/api/generated/trips/trips";

import { loadsKeys } from "../api/query-keys";

/**
 * The trip's saved route line (`GET /trips/{uuid}/route`, BAC-310). `geometry`
 * is null for never-routed / pre-ship trips or when the provider returned no
 * line — the map falls back to client-side Directions segments then. Keyed
 * under the loads root so `useRouteSaveMutation`'s blanket invalidation
 * refreshes it after a re-route.
 */
export function useTripSavedRouteQuery(tripUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.tripSavedRoute(scopeKey, tripUuid ?? ""),
    queryFn: () => tripsGetTripSavedRoute(tripUuid!),
    enabled: Boolean(scopeKey && tripUuid),
  });
}
