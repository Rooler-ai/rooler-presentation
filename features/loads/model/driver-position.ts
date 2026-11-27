/**
 * Where the driver is **right now**, out of the two feeds the load detail page
 * already holds.
 *
 * They are not comparable and must not be merged blindly (`TruckPositionRead`
 * spells this out): the ELD sweep writes `TripTruck.current_lat/current_long`
 * on a ~10-minute beat for every truck, while the driver app writes a fix
 * every one to two seconds — but only while it is running on a dispatched
 * route, which is a minority of trips. So neither feed is "the" answer: the
 * freshest dated reading is, and a reading with no timestamp never outranks
 * one that has a date on it.
 *
 * Pure on purpose — the map turns the result into a marker, but the "which
 * feed won, and which way is it pointing" decision is testable without a
 * Mapbox canvas.
 */

import type { TelematicsRead, TruckPositionRead } from "@/shared/api/generated/models";

import type { TrailPoint } from "./trip-trail";
import type { TripTruck } from "./types";

/** Which feed answered. Phone fixes are seconds old, telematics up to ~10 min. */
export type DriverPositionSource = "phone_gps" | "telematics";

export interface DriverPosition {
  lat: number;
  lng: number;
  /**
   * Degrees clockwise from north, or `null` when neither the fix carried one
   * nor the trail gave two distinct points to derive it from. Null means
   * "direction unknown" — never 0, which is a real heading (due north).
   */
  heading: number | null;
  /** When the reading was taken; `null` when the feed stamped none. */
  at: string | null;
  source: DriverPositionSource;
  /** Reverse-geocoded address. Telematics only — a phone fix has no address. */
  location: string | null;
  /** **km/h**, as both feeds store it. Convert on the way to the screen. */
  speedKph: number | null;
}

/** Truck fields this needs — a `TripTruck`, or anything carrying the same five. */
export type DriverPositionTruck = Pick<
  TripTruck,
  "current_lat" | "current_long" | "position_at" | "speed_kph" | "current_location"
>;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * Initial great-circle bearing from one point to the next, in degrees
 * clockwise from north. `null` for two coincident points: a parked truck has
 * no direction, and rotating an arrow to 0 would claim it is driving north.
 */
export function bearingBetween(
  from: { lat: number; lon: number },
  to: { lat: number; lon: number },
): number | null {
  if (from.lat === to.lat && from.lon === to.lon) return null;
  const phi1 = toRadians(from.lat);
  const phi2 = toRadians(to.lat);
  const deltaLambda = toRadians(to.lon - from.lon);
  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);
  const degrees = (Math.atan2(y, x) * 180) / Math.PI;
  return (degrees + 360) % 360;
}

const isPoint = (point: TrailPoint) => Number.isFinite(point.lat) && Number.isFinite(point.lon);

/** Milliseconds for a stamp, or `null` for absent/unparseable — never NaN. */
const stampMs = (value: string | null | undefined): number | null => {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
};

/**
 * The trail's last usable point, with a heading derived when it carried none.
 *
 * The trail merges both feeds now (`points[].source`), so its last point can
 * be an ELD ping on a telematics-only truck. A point without `source` predates
 * the merge, when the trail was phone GPS only.
 */
function fromTrail(points: readonly TrailPoint[]): DriverPosition | null {
  const usable = points.filter(isPoint);
  const last = usable[usable.length - 1];
  if (!last) return null;
  const previous = usable[usable.length - 2];
  return {
    lat: last.lat,
    lng: last.lon,
    heading:
      // 0 is due north, so only null/undefined falls through to the bearing.
      typeof last.heading === "number" && Number.isFinite(last.heading)
        ? ((last.heading % 360) + 360) % 360
        : previous
          ? bearingBetween(previous, last)
          : null,
    at: last.recorded_at ?? null,
    source: last.source === "telematics" ? "telematics" : "phone_gps",
    location: null,
    speedKph: last.speed_kph ?? null,
  };
}

/**
 * The backend's own resolved position (`GET /tracking/positions/current`).
 *
 * Preferred over the trip's embedded snapshot whenever it answered: it merges
 * both feeds server-side under the driver's `tracking_source` preference, and
 * it is the only telematics payload that carries a **heading** — without it an
 * ELD-only trip can never draw a direction, only a dot.
 */
function fromCurrent(position: TruckPositionRead | null | undefined): DriverPosition | null {
  if (!position) return null;
  const { lat, lon } = position;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return {
    lat,
    lng: lon,
    // 0 is due north — a real heading, so only a missing one falls through.
    heading:
      typeof position.heading === "number" && Number.isFinite(position.heading)
        ? ((position.heading % 360) + 360) % 360
        : null,
    at: position.position_at ?? null,
    source: position.position_source === "phone_gps" ? "phone_gps" : "telematics",
    location: position.location?.trim() || null,
    speedKph: position.speed_kph ?? null,
  };
}

/** The truck's telematics snapshot. It carries an address but no heading. */
function fromTelematics(truck: DriverPositionTruck | null | undefined): DriverPosition | null {
  if (!truck) return null;
  const { current_lat: lat, current_long: lng } = truck;
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    lat,
    lng,
    // The ELD feed gives no bearing on this payload, and the phone trail's
    // bearing describes a different position — leave it unknown rather than
    // point the arrow with someone else's number.
    heading: null,
    at: truck.position_at ?? null,
    source: "telematics",
    location: truck.current_location?.trim() || null,
    speedKph: truck.speed_kph ?? null,
  };
}

/** mph → km/h, the unit `DriverPosition` carries. */
const MPH_TO_KPH = 1.609344;

/**
 * The truck's own ELD snapshot (`GET /trucks/{uuid}/telematics`) as a
 * position — the Mapping modal's truck pin. Unlike the trip's embedded truck
 * it carries a heading. Its `speed` is **mph** as the provider reports it (the
 * backend's live board converts it the same way), so it is turned into km/h
 * here. The age is `located_at` only: `updated_at` is when the row was synced,
 * and dating the pin by it would make an hours-old reading look fresh.
 */
export function telematicsPosition(
  snapshot: TelematicsRead | null | undefined,
): DriverPosition | null {
  if (!snapshot) return null;
  const { latitude: lat, longitude: lng } = snapshot;
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    lat,
    lng,
    heading:
      typeof snapshot.heading === "number" && Number.isFinite(snapshot.heading)
        ? ((snapshot.heading % 360) + 360) % 360
        : null,
    at: snapshot.located_at ?? null,
    source: "telematics",
    location: snapshot.location?.trim() || null,
    speedKph: snapshot.speed == null ? null : snapshot.speed * MPH_TO_KPH,
  };
}

/**
 * The freshest position the page can show, or `null` when neither feed placed
 * the truck anywhere. A dated reading always beats an undated one — an
 * unstamped row is of unknown age, which is not the same as recent.
 */
export function driverPosition(
  points: readonly TrailPoint[] | null | undefined,
  truck: DriverPositionTruck | null | undefined,
  /**
   * The resolved row from `/tracking/positions/current`, when the page asked
   * for it. It supersedes the embedded snapshot — same truck, better answer —
   * but still competes with the phone trail on freshness below, because the
   * trail is appended to on every websocket fix while this is fetched once.
   */
  current?: TruckPositionRead | null,
): DriverPosition | null {
  const trail = fromTrail(points ?? []);
  const telematics = fromCurrent(current) ?? fromTelematics(truck);
  if (!trail) return telematics;
  if (!telematics) return trail;

  const trailMs = stampMs(trail.at);
  const telematicsMs = stampMs(telematics.at);
  if (trailMs === null) return telematicsMs === null ? trail : telematics;
  if (telematicsMs === null) return trail;
  /* On a tie, a phone fix wins: it is the finer feed — seconds apart rather
     than minutes — so on an equal stamp it is the one still moving. An ELD
     point on the trail loses the tie: it is usually the very ping the resolved
     row describes, and that row carries the address, the backend's own heading
     and the driver's tracking-source arbitration, which the trail point lacks. */
  if (telematicsMs === trailMs) return trail.source === "phone_gps" ? trail : telematics;
  return telematicsMs > trailMs ? telematics : trail;
}
