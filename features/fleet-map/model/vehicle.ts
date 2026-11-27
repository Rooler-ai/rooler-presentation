import type { MapStatus } from "@/shared/api/generated/models";

/**
 * Where the truck stands — the API's derived badge, taken as is so a status
 * the backend adds or drops shows up here as a type error. Rules:
 * docs/tasks/fleet-map.md, Backend contract; a truck with no driver is
 * `available`.
 */
export type FleetVehicleStatus = MapStatus;

export interface FleetPerson {
  uuid: string;
  name: string;
}

/** One truck on the map. Trucks only for now — trailers may join later. */
export interface FleetVehicle {
  uuid: string;
  /** Truck number, as the fleet boards print it. */
  number: string;
  status: FleetVehicleStatus;
  driver: FleetPerson | null;
  coDriver: FleetPerson | null;
  /** The dispatcher or the managing team — the API's `dispatch`, either kind. */
  dispatcher: FleetPerson | null;
  /** Null when the truck has never reported — listed, not pinned. */
  latitude: number | null;
  longitude: number | null;
  /** Reverse-geocoded address, one line; telematics positions only. */
  location: string | null;
  /** The engine is running — the Figma pin's On (blue) / Off (grey) variant. */
  engineOn: boolean;
  speedMph: number | null;
  headingDegrees: number | null;
  /** When the position was recorded (ISO) — the card's "Last update". */
  positionAt: string | null;
}
