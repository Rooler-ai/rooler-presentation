import type { MapAddress } from "@/shared/api/generated/models";

/** A street address in parts, as `GET /fleet/map/{truck_uuid}` sends it. Any part may be missing. */
export type FleetAddress = MapAddress;

/**
 * What the detail panel shows beyond the list's {@link FleetVehicle} (Figma
 * 5204:89503), loaded only for the truck that is open from
 * `GET /fleet/map/{truck_uuid}`. Every field may be missing and prints as a
 * dash.
 */
export interface FleetVehicleDetail {
  mcNumber: string | null;
  /** The first pickup (city, state) of the load the truck is on now. */
  from: string | null;
  /** The current position, reverse-geocoded — phone GPS positions included. */
  location: FleetAddress | null;
  odometerMiles: number | null;
  fuelPercent: number | null;
  mpg: number | null;
  /** Over the last 24 hours, from the ELD's utilization data. */
  idleSeconds: number | null;
  /** Engine running time over the last 24 hours. */
  runningSecondsDay: number | null;
}
