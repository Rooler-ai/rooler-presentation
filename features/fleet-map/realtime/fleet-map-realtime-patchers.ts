import type { FleetMapItem, FleetMapRead } from "@/shared/api/generated/models";
import type {
  PhonePositionUpdatedEventData,
  TruckLocationUpdatedEventData,
} from "@/shared/realtime/types";

import { deriveEngineOn } from "../model";

/*
 * Pure reducers over the cached `GET /fleet/map` response
 * (docs/tasks/fleet-map.md, Backend contract). Each returns the SAME object when nothing
 * changed, and replaces only the trucks it touches — the rest keep their
 * references, so their cards and pins are left alone. Both position patchers
 * also set `engine_on` by the backend's rule, so a pin recolours with the
 * move instead of waiting for the next fetch.
 */

const withItems = (read: FleetMapRead, items: FleetMapItem[], changed: boolean): FleetMapRead =>
  changed ? { ...read, items } : read;

const isLater = (next: string, current: string | null | undefined) =>
  !current || Date.parse(next) > Date.parse(current);

/**
 * One telematics sync cycle. The payload has no time of its own; the
 * envelope's `timestamp` becomes the trucks' `last_update`. An entry without
 * coordinates, or for a truck not on the map, is skipped.
 */
export const applyTruckLocations = (
  read: FleetMapRead,
  data: TruckLocationUpdatedEventData,
  timestamp: string | null,
): FleetMapRead => {
  const updates = new Map(data.trucks.map((truck) => [truck.truck_uuid, truck]));
  let changed = false;
  const items = read.items.map((item) => {
    const update = item.unit_type === "truck" ? updates.get(item.uuid) : undefined;
    if (!update || update.current_lat == null || update.current_long == null) return item;
    changed = true;
    const motionState = update.motion_state ?? item.motion_state;
    const speedKph = update.speed_kph ?? item.speed_kph;
    const patched: FleetMapItem = {
      ...item,
      lat: update.current_lat,
      lng: update.current_long,
      location: update.current_location ?? item.location,
      speed_kph: speedKph,
      heading: update.heading ?? item.heading,
      motion_state: motionState,
      engine_on: deriveEngineOn("telematics", motionState, speedKph),
      last_update: timestamp ?? item.last_update,
      position_source: "telematics",
    };
    return patched;
  });
  return withItems(read, items, changed);
};

/**
 * Phone GPS fixes, keyed by driver: each lands on the truck its driver or
 * co-driver sits in, and only if it is newer than what the truck shows — the
 * telematics feed may already have reported something fresher. The fix's
 * `speed` is km/h; a fix without a heading keeps the last one. A phone
 * position has no motion state, as in `GET /fleet/map`.
 */
export const applyPhonePositions = (
  read: FleetMapRead,
  fixes: PhonePositionUpdatedEventData[],
): FleetMapRead => {
  const byDriver = new Map(fixes.map((fix) => [fix.driver_uuid, fix]));
  let changed = false;
  const items = read.items.map((item) => {
    const fix =
      (item.driver && byDriver.get(item.driver.uuid)) ??
      (item.co_driver && byDriver.get(item.co_driver.uuid)) ??
      undefined;
    if (!fix || !isLater(fix.recorded_at, item.last_update)) return item;
    changed = true;
    const patched: FleetMapItem = {
      ...item,
      lat: fix.lat,
      lng: fix.lon,
      speed_kph: fix.speed,
      heading: fix.heading ?? item.heading,
      motion_state: null,
      engine_on: deriveEngineOn("phone_gps", null, fix.speed),
      last_update: fix.recorded_at,
      position_source: "phone_gps",
    };
    return patched;
  });
  return withItems(read, items, changed);
};

/** Whether any of these drivers sits in a truck on the map, as driver or co-driver. */
export const seatsAnyDriver = (read: FleetMapRead, driverUuids: (string | null)[]): boolean => {
  const wanted = new Set(driverUuids.filter((uuid): uuid is string => Boolean(uuid)));
  return read.items.some(
    (item) =>
      (item.driver && wanted.has(item.driver.uuid)) ||
      (item.co_driver && wanted.has(item.co_driver.uuid)),
  );
};

/** Drops deleted trucks right away, before the refetch confirms it. */
export const removeTrucks = (read: FleetMapRead, truckUuids: string[]): FleetMapRead => {
  if (truckUuids.length === 0) return read;
  const gone = new Set(truckUuids);
  const items = read.items.filter((item) => !(item.unit_type === "truck" && gone.has(item.uuid)));
  return items.length === read.items.length ? read : { ...read, items, count: items.length };
};
