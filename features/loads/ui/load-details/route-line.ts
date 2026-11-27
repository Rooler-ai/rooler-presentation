import type { RouteLineGeometry, RoutePreviewLine } from "./trip-map-section";

/**
 * Narrow a route's loose `geometry` (every endpoint types it as an open object)
 * to the GeoJSON LineString the map can draw. Null when absent or malformed, so
 * the map falls back to its per-leg drawing rather than throwing on a shape the
 * provider mangled.
 *
 * Type-only import of the map's types, so this module stays free of
 * `mapbox-gl` — it is pulled into dialogs that must not carry the map bundle.
 */
export function toRouteLine(geometry: unknown): RouteLineGeometry | null {
  if (!geometry || typeof geometry !== "object") return null;
  const { type, coordinates } = geometry as { type?: unknown; coordinates?: unknown };
  if (type !== "LineString" || !Array.isArray(coordinates)) return null;
  const coords = coordinates.filter(
    (c): c is [number, number] =>
      Array.isArray(c) && c.length >= 2 && typeof c[0] === "number" && typeof c[1] === "number",
  );
  return coords.length > 1 ? { type: "LineString", coordinates: coords } : null;
}

/** The saved route as the map's single selected line, or nothing to draw. */
export function toSavedRouteLines(geometry: unknown): RoutePreviewLine[] {
  const line = toRouteLine(geometry);
  return line ? [{ geometry: line, selected: true }] : [];
}
