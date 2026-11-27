import { compassDirection, fmtMinutes } from "@/shared/lib/telemetry-format";

import type { FleetAddress } from "./vehicle-detail";

/* The detail panel's readouts (Figma 5204:89503) — a dash for anything missing. */

const DASH = "—";

const odometerFmt = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 131439.97 → "131,439.97". */
export const formatOdometer = (miles: number | null) =>
  miles == null ? DASH : odometerFmt.format(miles);

/** 6 → "6%". */
export const formatFuel = (percent: number | null) =>
  percent == null ? DASH : `${Math.round(percent)}%`;

/** 8.13 → "8.13 miles" — Figma's wording for miles per gallon. */
export const formatMpg = (mpg: number | null) => (mpg == null ? DASH : `${mpg.toFixed(2)} miles`);

/** 3900 s → "1h 5m". */
export const formatDuration = (seconds: number | null) =>
  seconds == null ? DASH : fmtMinutes(Math.round(seconds / 60));

/** 61.6 → "62 mph". */
export const formatSpeed = (mph: number | null) => (mph == null ? DASH : `${Math.round(mph)} mph`);

/** 2 → "N". */
export const formatHeading = (degrees: number | null) =>
  degrees == null ? DASH : compassDirection(degrees);

/**
 * An address as the panel's two lines — the street, then "City, ST, 60404"
 * (Figma 5209:90567) —
 * from whatever parts there are; null when there are none.
 */
export const formatAddressLines = (
  address: FleetAddress | null,
): { street: string | null; place: string | null } | null => {
  if (!address) return null;
  const place = [address.city, address.state, address.zip].filter(Boolean).join(", ") || null;
  return address.street || place ? { street: address.street ?? null, place } : null;
};
