import type {
  FleetMapItem,
  FleetMapRead,
  FleetMapTruckDetail,
  MapPlaceRef,
} from "@/shared/api/generated/models";

import type { FleetVehicle } from "./vehicle";
import type { FleetVehicleDetail } from "./vehicle-detail";

const MPH_PER_KPH = 0.621371;

export const mapFleetMapItem = (item: FleetMapItem): FleetVehicle => ({
  uuid: item.uuid,
  number: item.number,
  status: item.status,
  driver: item.driver ? { uuid: item.driver.uuid, name: item.driver.name } : null,
  coDriver: item.co_driver ? { uuid: item.co_driver.uuid, name: item.co_driver.name } : null,
  dispatcher: item.dispatch ? { uuid: item.dispatch.uuid, name: item.dispatch.label } : null,
  latitude: item.lat ?? null,
  longitude: item.lng ?? null,
  location: item.location ?? null,
  // The API infers it from motion (no provider reports ignition); null is
  // unknown, drawn grey like off.
  engineOn: item.engine_on === true,
  speedMph: item.speed_kph == null ? null : item.speed_kph * MPH_PER_KPH,
  headingDegrees: item.heading ?? null,
  positionAt: item.last_update ?? null,
});

/** `GET /fleet/map` → the page's trucks, in the API's order (latest update first). */
export const mapFleetMapRead = (read: FleetMapRead): FleetVehicle[] =>
  read.items.map(mapFleetMapItem);

/** The current load's first pickup, as "Dallas, TX". */
const placeLabel = (place: MapPlaceRef | null | undefined): string | null =>
  [place?.city, place?.state].filter(Boolean).join(", ") || null;

/** `GET /fleet/map/{truck_uuid}` → the detail panel's readouts. */
export const mapFleetTruckDetail = (read: FleetMapTruckDetail): FleetVehicleDetail => ({
  mcNumber: read.mc_number ?? null,
  from: placeLabel(read.from),
  location: read.address ?? null,
  odometerMiles: read.odometer ?? null,
  fuelPercent: read.fuel_percentage ?? null,
  mpg: read.mpg ?? null,
  idleSeconds: read.idle_time_s ?? null,
  runningSecondsDay: read.running_time_s ?? null,
});
