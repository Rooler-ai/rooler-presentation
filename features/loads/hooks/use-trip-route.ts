"use client";

import { useQueries } from "@tanstack/react-query";
import { env } from "@/shared/config/env";
import { reportMapboxRequestFailure } from "@/shared/lib/maps-monitoring";

const MAPBOX_TOKEN = env.mapboxToken;

export interface RoutePoint {
  lng: number;
  lat: number;
}

export interface RouteSegmentInput {
  from: RoutePoint;
  to: RoutePoint;
}

export interface RouteSegment {
  coordinates: [number, number][];
}

interface DirectionsResponse {
  routes?: Array<{
    geometry: { type: "LineString"; coordinates: [number, number][] };
  }>;
}

function key(p: RoutePoint) {
  return `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`;
}

async function fetchSegment(from: RoutePoint, to: RoutePoint): Promise<[number, number][] | null> {
  const coords = `${key(from)};${key(to)}`;
  const url =
    `https://api.mapbox.com/directions/v5/mapbox/driving/${coords}` +
    `?geometries=geojson&overview=full&access_token=${MAPBOX_TOKEN}`;
  const res = await fetch(url);
  if (!res.ok) {
    // The leg falls back to a straight line; only a token/quota status is an event (F049).
    reportMapboxRequestFailure("directions", res.status);
    return null;
  }
  const data = (await res.json()) as DirectionsResponse;
  return data.routes?.[0]?.geometry.coordinates ?? null;
}

/**
 * Ask Mapbox Directions once per leg so each leg caches independently (waypoint
 * edits only refetch the legs they touch). Falls back to a straight line for
 * any leg the API fails to return. Mapbox caps a single request at 25 points,
 * but each leg here has only two, so we're safe. Focus-refetching a road line
 * is pure noise (and billed per request), so only remounts refetch.
 */
export function useTripRouteSegments(segments: RouteSegmentInput[]): RouteSegment[] {
  const queries = useQueries({
    queries: segments.map((seg) => ({
      queryKey: ["loads", "trip-route-leg", key(seg.from), key(seg.to)],
      queryFn: () => fetchSegment(seg.from, seg.to),
      enabled: Boolean(MAPBOX_TOKEN),
      refetchOnWindowFocus: false,
    })),
  });

  return segments.map((seg, i) => ({
    coordinates:
      queries[i]?.data ??
      ([
        [seg.from.lng, seg.from.lat],
        [seg.to.lng, seg.to.lat],
      ] as [number, number][]),
  }));
}
