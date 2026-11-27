"use client";

import { useQuery } from "@tanstack/react-query";

import { env } from "@/shared/config/env";
import { reportMapboxRequestFailure } from "@/shared/lib/maps-monitoring";

interface MapboxReverseResponse {
  features?: { properties?: { full_address?: string; place_formatted?: string; name?: string } }[];
}

/**
 * Reverse-geocode coordinates into a place, via the Mapbox Geocoding API (the
 * same stack as the app's maps) — the counterpart of {@link useGeocodedAddress}.
 * For records that store only a fix (a PTI location step, a trail point) and
 * have to say *where* that is: a pair of decimals names nothing to a
 * dispatcher, and the map alone only answers it at the zoom they happen to be at.
 *
 * Cached forever per rounded coordinate: a fix does not move, and five decimals
 * (about a metre) is far finer than any address changes at, so rounding keeps
 * two readings of the same spot on one cache entry instead of two lookups.
 *
 * `address` is null while resolving, when either coordinate is missing, when
 * the token is absent, or when Mapbox has no name for the spot — open water and
 * unnamed desert are real answers, and the caller falls back to the numbers.
 */
export function useReverseGeocodedAddress(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): { address: string | null; isResolving: boolean } {
  const token = env.mapboxToken;
  const hasPoint =
    latitude != null &&
    longitude != null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);
  const lat = hasPoint ? Number(latitude.toFixed(5)) : null;
  const lng = hasPoint ? Number(longitude.toFixed(5)) : null;

  const { data, isLoading } = useQuery({
    queryKey: ["reverse-geocoded-address", lat, lng],
    enabled: Boolean(hasPoint && token),
    staleTime: Infinity,
    queryFn: async (): Promise<string | null> => {
      const url = new URL("https://api.mapbox.com/search/geocode/v6/reverse");
      url.searchParams.set("latitude", String(lat));
      url.searchParams.set("longitude", String(lng));
      url.searchParams.set("limit", "1");
      url.searchParams.set("access_token", token!);
      const res = await fetch(url);
      if (!res.ok) {
        // No name for this spot — a breadcrumb; a token/quota status is the one thing reported (F049).
        reportMapboxRequestFailure("reverse-geocode", res.status);
        return null;
      }
      const body = (await res.json()) as MapboxReverseResponse;
      const props = body.features?.[0]?.properties;
      return props?.full_address || props?.place_formatted || props?.name || null;
    },
  });

  return {
    address: data ?? null,
    isResolving: Boolean(hasPoint && token) && isLoading,
  };
}
