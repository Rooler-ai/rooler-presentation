import { breadcrumb, rateLimited, reportError } from "./monitoring";

export type MapboxRequestKind = "directions" | "geocode" | "reverse-geocode";

/** Statuses that mean the token or the quota is the problem — not the address (F049). */
const TOKEN_OR_QUOTA_STATUSES: ReadonlySet<number> = new Set([401, 403, 429]);

/**
 * A Mapbox request answered non-2xx. Most such answers are expected — an
 * address Mapbox cannot place, a leg it cannot route — and every hook falls
 * back (no pin, a straight line), so they stay breadcrumbs. A 401/403/429 means
 * every map on the page is about to degrade for a reason we own (token, quota):
 * that is one event per kind+status per minute, so a page of pins cannot burn
 * the quota (F049).
 */
export function reportMapboxRequestFailure(kind: MapboxRequestKind, status: number): void {
  breadcrumb("maps", `mapbox ${kind} failed`, { status }, "warning");
  if (!TOKEN_OR_QUOTA_STATUSES.has(status)) return;
  if (rateLimited(`mapbox:${kind}:${status}`, 1)) return;
  reportError(new Error(`Mapbox ${kind} rejected with ${status}`), {
    tags: { provider: "mapbox", maps: kind, http_status: status },
    fingerprint: ["mapbox-request", kind, String(status)],
  });
}

/**
 * `<Map onError>` before the style ever loaded — bad token, blocked network,
 * no WebGL. The surface swaps to its fallback and this is the one report for
 * it; tile hiccups after load never reach here (the surfaces filter on
 * `isStyleLoaded`). Rate-limited because mapbox-gl re-fires once per failed
 * resource (§2.8, F064).
 */
export function reportMapboxLoadError(surface: string, error: unknown): void {
  breadcrumb("maps", `mapbox failed to load (${surface})`, undefined, "error");
  if (rateLimited("mapbox:load-error", 3)) return;
  reportError(error instanceof Error ? error : new Error("Mapbox failed to load"), {
    tags: { provider: "mapbox", surface },
    fingerprint: ["mapbox-load-error", surface],
  });
}

/** Directions statuses that mean "no road between these pins", not a broken integration. */
const EXPECTED_DIRECTIONS_CODES: ReadonlySet<string> = new Set([
  "ZERO_RESULTS",
  "NOT_FOUND",
  "MAX_WAYPOINTS_EXCEEDED",
  "MAX_ROUTE_LENGTH_EXCEEDED",
]);

/**
 * `DirectionsService.route()` rejected. The pins still render without the
 * polyline, so an unroutable pair is a breadcrumb; a key/quota refusal
 * (`REQUEST_DENIED`, `OVER_QUERY_LIMIT`, …) is reported, rate-limited per
 * minute because every waypoint edit re-asks (F064).
 */
export function reportGoogleDirectionsFailure(surface: string, error: unknown): void {
  const code =
    typeof error === "object" &&
    error !== null &&
    typeof (error as { code?: unknown }).code === "string"
      ? (error as { code: string }).code
      : undefined;
  breadcrumb("maps", `google directions failed (${surface})`, { code }, "warning");
  if (code && EXPECTED_DIRECTIONS_CODES.has(code)) return;
  if (rateLimited("google-directions:error", 3)) return;
  reportError(error, {
    tags: { provider: "google-maps", surface, ...(code ? { code } : {}) },
    fingerprint: ["google-directions", surface, code ?? "unknown"],
  });
}
