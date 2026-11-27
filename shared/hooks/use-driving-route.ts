"use client";

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";

import { env } from "@/shared/config/env";
import { reportMapboxRequestFailure } from "@/shared/lib/maps-monitoring";

import type { GeocodedPoint } from "./use-geocoded-address";

const MAPBOX_TOKEN = env.mapboxToken;

interface DirectionsResponse {
  routes?: Array<{
    geometry: { type: "LineString"; coordinates: [number, number][] };
    /** Driving distance of the leg, in metres. */
    distance?: number;
  }>;
}

/** One leg as the API answered it: the shape to draw and how far it runs. */
interface Leg {
  coordinates: [number, number][];
  meters: number | null;
}

/** The route as a whole — the polyline to draw, and its driving distance. */
export interface DrivingRoute {
  line: [number, number][];
  /**
   * Total driving distance in metres, or `null` while any leg is still
   * unanswered — a partial sum would read as a shorter trip than it is.
   */
  meters: number | null;
}

const key = (p: GeocodedPoint) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`;

async function fetchLeg(from: GeocodedPoint, to: GeocodedPoint): Promise<Leg | null> {
  const url =
    `https://api.mapbox.com/directions/v5/mapbox/driving/${key(from)};${key(to)}` +
    `?geometries=geojson&overview=full&access_token=${MAPBOX_TOKEN}`;
  const res = await fetch(url);
  if (!res.ok) {
    // The leg falls back to a straight line below; only a token/quota status is an event (F049).
    reportMapboxRequestFailure("directions", res.status);
    return null;
  }
  const data = (await res.json()) as DirectionsResponse;
  const route = data.routes?.[0];
  if (!route) return null;
  return {
    coordinates: route.geometry.coordinates,
    meters: typeof route.distance === "number" ? route.distance : null,
  };
}

/**
 * The driving route through an ordered point list — the polyline to draw and
 * its total distance — one Mapbox Directions request per leg (so edits refetch only the legs they touch — same shape as
 * the loads trip-route hook, generic key). Any leg the API fails to return
 * falls back to a straight line, so the route never has gaps. Directions are
 * billed per request — no focus refetching, only remounts.
 */
export function useDrivingRoute(points: GeocodedPoint[]): DrivingRoute {
  const legs = useMemo(
    () =>
      points.length > 1 ? points.slice(0, -1).map((from, i) => ({ from, to: points[i + 1]! })) : [],
    [points],
  );

  const queries = useQueries({
    queries: legs.map((leg) => ({
      queryKey: ["driving-route-leg", key(leg.from), key(leg.to)] as const,
      queryFn: () => fetchLeg(leg.from, leg.to),
      enabled: Boolean(MAPBOX_TOKEN),
      staleTime: Infinity,
      refetchOnWindowFocus: false,
    })),
  });

  // A hook's dependency array must keep its size across renders, and the leg
  // count doesn't — fingerprint the per-leg results into one stable string.
  const dataFingerprint = queries
    .map((q) => (q.data ? `${q.data.coordinates.length}:${q.data.meters ?? "·"}` : "·"))
    .join("|");

  return useMemo(() => {
    let meters: number | null = 0;
    const line = legs.flatMap((leg, i) => {
      const answered = queries[i]?.data ?? null;
      // A leg the API did not answer falls back to a straight line so the route
      // never has gaps — but its length is unknown, which voids the total.
      if (answered?.meters == null) meters = null;
      else if (meters !== null) meters += answered.meters;

      const coords =
        answered?.coordinates ??
        ([
          [leg.from.lng, leg.from.lat],
          [leg.to.lng, leg.to.lat],
        ] as [number, number][]);
      // Drop each leg's first point after the first leg — it duplicates the
      // previous leg's endpoint.
      return i === 0 ? coords : coords.slice(1);
    });

    return { line, meters: legs.length ? meters : null };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `queries` identity churns per render; the fingerprint tracks its data
  }, [legs, dataFingerprint]);
}
