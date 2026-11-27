"use client";

import { useQuery } from "@tanstack/react-query";

import { env } from "@/shared/config/env";
import { reportMapboxRequestFailure } from "@/shared/lib/maps-monitoring";

export interface GeocodedPoint {
  lat: number;
  lng: number;
}

interface MapboxGeocodeResponse {
  features?: { geometry?: { coordinates?: [number, number] } }[];
}

/**
 * Forward-geocode a free-form address into map coordinates via the Mapbox
 * Geocoding API (same stack as the app's maps). For records that store only
 * an address string (inspection location, …) but need a map pin.
 *
 * Results are cached per address for the session. `point` is `null` when the
 * address is empty, the token is missing, or Mapbox cannot resolve it —
 * `isResolving` is `true` only while a lookup is actually in flight.
 */
export function useGeocodedAddress(address: string | null | undefined): {
  point: GeocodedPoint | null;
  isResolving: boolean;
} {
  const trimmed = address?.trim() || null;
  const token = env.mapboxToken;

  const { data, isLoading } = useQuery({
    queryKey: ["geocoded-address", trimmed],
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
  });

  return {
    point: data ?? null,
    isResolving: Boolean(trimmed && token) && isLoading,
  };
}
