/*
 * The pure half of the pins' movement (docs/tasks/fleet-map.md, D6): what a
 * pin looks like on the map, how a fresh fleet compares with what is drawn,
 * and where a sliding pin is mid-way. The map half — Mapbox, frames, time —
 * lives in `ui/use-fleet-pins.ts`.
 */

/** One pin as drawn: its spot plus what picks its image. */
export interface PinState {
  lng: number;
  lat: number;
  status: string;
  engine: "on" | "off";
}

export type LngLat = [number, number];

/** Ease in and out — a pin sets off and arrives gently rather than at full speed. */
export const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

/** The point `t` (0–1, already eased) of the way from `from` to `to`. */
export const lerpLngLat = (from: LngLat, to: LngLat, t: number): LngLat => [
  from[0] + (to[0] - from[0]) * t,
  from[1] + (to[1] - from[1]) * t,
];

/** Same trucks on both sides? Only then can pins move; otherwise the set is redrawn. */
export const sameMembers = (a: ReadonlyMap<string, unknown>, b: ReadonlyMap<string, unknown>) =>
  a.size === b.size && [...b.keys()].every((uuid) => a.has(uuid));

export const sameLook = (a: PinState, b: PinState) =>
  a.status === b.status && a.engine === b.engine;
