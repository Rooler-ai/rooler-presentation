import { useQuery } from "@tanstack/react-query";

import { useRealtimeStatus } from "@/shared/realtime/use-realtime-status";
import { useScopeKey } from "@/shared/tenancy";

import { fleetMapApi } from "../api/fleet-map";
import { fleetMapKeys } from "../api/query-keys";
import { mapFleetMapRead } from "../model/mappers";

/*
 * A safety net under the realtime feed, not the way the map stays live: with
 * the socket up it only catches an event lost on the way, so 10 minutes; with
 * it down (or not up yet) nothing else updates the map, so 2. Polling pauses
 * in a hidden tab (TanStack's default), and coming back to the tab refetches
 * once the data is stale. A reconnect refetches on its own
 * (`app/providers/realtime-provider.tsx`).
 */
const POLL_LIVE_MS = 10 * 60_000;
const POLL_OFFLINE_MS = 2 * 60_000;

/**
 * The map page's trucks. The cache holds the raw `FleetMapRead` so realtime
 * patches can write the API's own shape; `select` maps it, and structural
 * sharing keeps unchanged trucks by reference — their cards don't re-render.
 */
export function useFleetTrucksQuery() {
  const scopeKey = useScopeKey();
  const realtime = useRealtimeStatus();
  return useQuery({
    queryKey: fleetMapKeys.trucks(scopeKey),
    queryFn: fleetMapApi.listFleetTrucks,
    select: mapFleetMapRead,
    enabled: Boolean(scopeKey),
    refetchInterval: realtime === "connected" ? POLL_LIVE_MS : POLL_OFFLINE_MS,
    refetchOnWindowFocus: true,
  });
}
