"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { getDispatchPreview } from "../api/trip";
import { loadsKeys } from "../api/query-keys";

export interface DispatchPreviewFlags {
  /** Render the saved fuel plan's stop count + total cost into the message. */
  includeFuelStops?: boolean;
  /** Render the Google Maps route + fuel-stops link into the message. */
  includeRouteMap?: boolean;
}

/**
 * The dispatch message the driver would receive, rendered but not sent
 * (`GET /trips/{uuid}/dispatch/preview`).
 *
 * The backend renders the user's dispatch template — or the system default —
 * against the trip's load, broker, stops and mileage, so what comes back
 * reflects the trip as it stands right now. It is a pure read: no message
 * leaves the system, and a locked load previews as happily as any other.
 *
 * `includeFuelStops` / `includeRouteMap` are the dispatcher's own send toggles,
 * passed straight through so the rendered text tracks them: a message previewed
 * with a map link and sent without one would make the preview a lie. They
 * default to the API's defaults (both on), and only telegram/email carry them —
 * mobile push renders none of it.
 *
 * Only fetched while the dialog is open (`enabled`), and never cached stale —
 * editing a stop or the crew changes what the driver would be told.
 */
export function useDispatchPreviewQuery(
  tripUuid: string | null | undefined,
  enabled: boolean,
  { includeFuelStops = true, includeRouteMap = true }: DispatchPreviewFlags = {},
) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.dispatchPreview(
      scopeKey,
      tripUuid ?? "none",
      includeFuelStops,
      includeRouteMap,
    ),
    queryFn: () =>
      getDispatchPreview(tripUuid as string, {
        include_fuel_stops: includeFuelStops,
        include_route_map: includeRouteMap,
      }),
    enabled: Boolean(enabled && scopeKey && tripUuid),
    staleTime: 0,
  });
}
