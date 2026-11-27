"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { realtimeEventBus } from "@/shared/realtime/event-bus";
import type { TripTrailRead } from "@/shared/api/generated/models";
import type { ScopeKey } from "@/shared/tenancy";

import { loadsKeys } from "../api/query-keys";

export interface UseTripTrackingRealtimeOptions {
  /** The page's `useScopeKey()` — the trail and route caches are keyed on it. */
  scopeKey: ScopeKey;
  /** The open trip, or null when no trip tab is selected. */
  tripUuid: string | null;
  /** Driver + co-driver on that trip — see the correlation note below. */
  driverUuids: string[];
}

/**
 * Keep the open trip's trail live (`tracking:company-{id}`, see
 * `docs/guides/load-map-layers.md`).
 *
 * Three events matter here:
 *  - `phone_position_updated` — one fix. Appended straight onto the cached
 *    trail, because a refetch per GPS fix on a multi-day haul would be tens of
 *    thousands of round-trips for one point each.
 *  - `truck_deviation` — the state machine's own transitions. `reroute_applied`
 *    means the drawn planned line is stale and carries no geometry, so it is a
 *    refetch trigger; `rejoined` closes an excursion, and the summary rows come
 *    from the backend, so that one refetches too.
 *  - `fuel_plan_changed` — a re-plan went live or is waiting for a dispatcher
 *    decision; the plan is refetched.
 *
 * **Correlation caveat:** both events key on `trip_route_uuid` — the route
 * version, not the trip — and no endpoint the detail page calls returns that
 * id. So the match is on `driver_uuid`, which holds because a driver runs one
 * trip at a time. If the backend ever puts `trip_route_uuid` on
 * `GET /trips/{uuid}/route`, match on that instead. `fuel_plan_changed` is
 * the exception: it carries `trip_uuid`, so it is matched on the trip and
 * stays live on a trip with no driver assigned.
 */
export function useTripTrackingRealtime({
  scopeKey,
  tripUuid,
  driverUuids,
}: UseTripTrackingRealtimeOptions): void {
  const queryClient = useQueryClient();
  /* Effect identity must not change on every render just because the caller
     built a fresh array — the drivers on a trip barely change. */
  const driverKey = driverUuids.filter(Boolean).sort().join(",");

  useEffect(() => {
    if (!tripUuid) return;
    const fuelPlanKey = loadsKeys.tripFuelPlan(scopeKey, tripUuid);
    return realtimeEventBus.onCompanyEvent("fuel_plan_changed", (_qc, _cid, data) => {
      if (data.trip_uuid !== tripUuid) return;
      return queryClient.invalidateQueries({ queryKey: fuelPlanKey });
    });
  }, [scopeKey, tripUuid, queryClient]);

  useEffect(() => {
    if (!tripUuid) return;
    const drivers = new Set(driverKey ? driverKey.split(",") : []);
    if (drivers.size === 0) return;

    const positionsKey = loadsKeys.tripPositions(scopeKey, tripUuid);
    const routeKey = loadsKeys.tripSavedRoute(scopeKey, tripUuid);

    const unbind = [
      realtimeEventBus.onCompanyEvent("phone_position_updated", (_qc, _cid, data) => {
        if (!drivers.has(data.driver_uuid)) return;
        queryClient.setQueryData<TripTrailRead>(positionsKey, (previous) => {
          // Nothing cached yet → the query is about to fetch this fix anyway.
          if (!previous) return previous;
          // A reconnect can replay a publication; the trail is ordered by
          // capture time, so an already-seen instant is a duplicate.
          const last = previous.points.at(-1);
          if (last && last.recorded_at >= data.recorded_at) return previous;
          return {
            ...previous,
            fix_count: previous.fix_count + 1,
            returned: previous.returned + 1,
            points: [
              ...previous.points,
              {
                recorded_at: data.recorded_at,
                lat: data.lat,
                lon: data.lon,
                /* The stream calls it `speed`; the trail calls it `speed_kph`.
                   Both are km/h — the device's m/s is converted once, at
                   ingest — so this is a rename, not a conversion. */
                speed_kph: data.speed,
                /* Was hardcoded null, which quietly cost the marker its arrow:
                   every live fix landed headingless, so direction fell back to
                   the bearing between the last two points — and a parked truck,
                   whose two points are the same place, has no bearing at all. */
                heading: data.heading ?? null,
                lateral_m: data.lateral_m,
                deviation_state: data.deviation_state,
                /* The stream carries `leg` now, computed against the same
                   boundary as the trail endpoint — so the deadhead→loaded
                   switch lands on the live fix instead of waiting for the next
                   refetch. Carry-forward survives only as the fallback for the
                   null a waypoint-less trip returns, where flipping the newest
                   point out of grey would recolour it against a line the truck
                   has not joined. */
                leg: data.leg ?? last?.leg ?? null,
                /* This stream is the driver app's — telematics fixes reach the
                   trail only through the endpoint. */
                source: "phone",
              },
            ],
          };
        });
      }),

      realtimeEventBus.onCompanyEvent("truck_deviation", (_qc, _cid, data) => {
        if (!drivers.has(data.driver_uuid)) return;
        if (data.kind === "reroute_applied") {
          // The planned line the map is drawing is now the wrong one, and the
          // trail's lateral distances are measured against the new one.
          void queryClient.invalidateQueries({ queryKey: routeKey });
          void queryClient.invalidateQueries({ queryKey: positionsKey });
          return;
        }
        if (data.kind === "rejoined") {
          // An excursion just closed — `off_route_segments` is the backend's
          // to compute, so ask for it rather than reconstructing one here.
          void queryClient.invalidateQueries({ queryKey: positionsKey });
        }
      }),
    ];

    return () => unbind.forEach((fn) => fn());
  }, [scopeKey, tripUuid, driverKey, queryClient]);
}
