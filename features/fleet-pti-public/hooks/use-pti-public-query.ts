"use client";

import { useQuery } from "@tanstack/react-query";

import { fleetPtiPublicApi } from "../api/requests";
import { fleetPtiPublicKeys } from "../api/query-keys";

/**
 * The occurrence behind a PTI link token. Unauthenticated; 404 is an unknown
 * or replaced link, 410 an expired one. Every write hands back the fresh
 * occurrence itself, so this never needs a background refetch — the read
 * quota (60/min per IP+token) is for opening the link, not polling it.
 */
export function usePtiPublicQuery(token: string) {
  return useQuery({
    queryKey: fleetPtiPublicKeys.occurrence(token),
    queryFn: () => fleetPtiPublicApi.get(token),
    enabled: Boolean(token),
    staleTime: Infinity,
    retry: false,
  });
}
