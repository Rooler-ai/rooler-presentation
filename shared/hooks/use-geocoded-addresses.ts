"use client";

import { useQueries } from "@tanstack/react-query";

import { env } from "@/shared/config/env";
import { reportMapboxRequestFailure } from "@/shared/lib/maps-monitoring";

import type { GeocodedPoint } from "./use-geocoded-address";

interface MapboxGeocodeResponse {
  features?: { geometry?: { coordinates?: [number, number] } }[];
}

/**
 * Plural sibling of `useGeocodedAddress` — one lookup per address, positions
 * preserved (`points[i]` answers `addresses[i]`, `null` while resolving or
 * unresolvable). Shares the singular hook's query key, so an address geocoded
 * by either hook is cached for both.
 */
export function useGeocodedAddresses(addresses: (string | null | undefined)[]): {
  points: (GeocodedPoint | null)[];
  isResolving: boolean;
} {
  const token = env.mapboxToken;

  const results = useQueries({
    queries: addresses.map((address) => {
      const trimmed = address?.trim() || null;
      return {
        queryKey: ["geocoded-address", trimmed] as const,
        enabled: Boolean(trimmed && token),
        staleTime: Infinity,
        queryFn: async (): Promise<GeocodedPoint | null> => {
          const url = new URL("https://api.mapbox.com/search/geocode/v6/forward");
          url.searchParams.set("q", trimmed!);
          url.searchParams.set("limit", "1");
          url.searchParams.set("access_token", token!);
          const res = await fetch(url);
          if (!res.ok) {
            // No pin for this address — a breadcrumb, not a QueryCache event per
            // unplaceable string; a token/quota status is the one thing reported (F049).
            reportMapboxRequestFailure("geocode", res.status);
            return null;
          }
          const body = (await res.json()) as MapboxGeocodeResponse;
          const coords = body.features?.[0]?.geometry?.coordinates;
          return coords ? { lng: coords[0], lat: coords[1] } : null;
        },
      };
    }),
  });

  return {
    points: results.map((r) => r.data ?? null),
    isResolving: results.some((r) => r.isLoading),
  };
}
