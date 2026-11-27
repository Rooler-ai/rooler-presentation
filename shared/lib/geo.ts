/**
 * Great-circle distance between two fixes — the one haversine in the app.
 *
 * Both callers that grew their own (the loads trip trail, in metres; the fleet
 * repair-shop list, in miles) differed only in the unit and in the radius
 * constant they happened to pick, so the maths lives here once and each host
 * converts. A feature cannot import another feature, which is exactly why the
 * second copy appeared.
 *
 * Straight-line only: nothing here knows about roads. Anything shown to an
 * operator must say so ("direct"), or a shop across a river reads as a 12-mile
 * drive it is not.
 */

/** `lon`, not `lng` — the shape the trip trail and Mapbox tuples already use. */
export interface LatLon {
  lat: number;
  lon: number;
}

/** IUGG mean Earth radius. */
const EARTH_RADIUS_M = 6_371_008.8;
const METRES_PER_MILE = 1609.344;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/** Great-circle metres between two fixes. */
export function haversineMetres(a: LatLon, b: LatLon): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLon = toRadians(b.lon - a.lon);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  // Clamped: floating point can push `h` a hair past 1 for antipodal fixes, and
  // `Math.asin` would answer NaN.
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function metresToMiles(metres: number): number {
  return metres / METRES_PER_MILE;
}

/** Great-circle miles between two fixes — `haversineMetres` in US units. */
export function haversineMiles(a: LatLon, b: LatLon): number {
  return metresToMiles(haversineMetres(a, b));
}

/**
 * The freight runs US / Canada / Mexico, so every map keeps its camera on
 * North America: pass this as Mapbox `maxBounds` (`[[west, south], [east,
 * north]]`), and leave positions outside it out of any "fit everything" box.
 */
export const NORTH_AMERICA_BOUNDS: [[number, number], [number, number]] = [
  [-170, 5],
  [-50, 75],
];

/** Whether a position lies inside `NORTH_AMERICA_BOUNDS` — a fix the map can show. */
export function isInNorthAmerica(lng: number, lat: number): boolean {
  const [[west, south], [east, north]] = NORTH_AMERICA_BOUNDS;
  return lng >= west && lng <= east && lat >= south && lat <= north;
}
