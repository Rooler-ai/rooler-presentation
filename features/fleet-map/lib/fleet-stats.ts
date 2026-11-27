import { isInNorthAmerica } from "@/shared/lib/geo";

import { FLEET_STATUS_BAR, type FleetVehicle, type FleetVehicleStatus } from "../model";

/** The status bar's selection: every unit, or one status. */
export type FleetStatusFilter = "all" | FleetVehicleStatus;

/** The status bar's selection read back from the address; anything unknown is All. */
export const parseStatusFilter = (value: string | null): FleetStatusFilter =>
  FLEET_STATUS_BAR.find((status) => status === value) ?? "all";

export const countFleetStatuses = (
  vehicles: FleetVehicle[],
): Record<FleetVehicleStatus, number> => {
  const counts = { available: 0, home: 0, shop: 0, in_transit: 0 };
  for (const vehicle of vehicles) counts[vehicle.status] += 1;
  return counts;
};

export const filterFleetByStatus = (
  vehicles: FleetVehicle[],
  status: FleetStatusFilter,
): FleetVehicle[] =>
  status === "all" ? vehicles : vehicles.filter((vehicle) => vehicle.status === status);

export type LngLatBounds = [[number, number], [number, number]];

/**
 * South-west / north-east corners around every positioned unit; null when none
 * has a position. A fix outside North America (a bad 0,0 ping) is left out:
 * the map can't show it, so it must not widen the box the fleet is framed in.
 */
export const fleetBounds = (vehicles: FleetVehicle[]): LngLatBounds | null => {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const { latitude, longitude } of vehicles) {
    if (latitude == null || longitude == null) continue;
    if (!isInNorthAmerica(longitude, latitude)) continue;
    west = Math.min(west, longitude);
    east = Math.max(east, longitude);
    south = Math.min(south, latitude);
    north = Math.max(north, latitude);
  }
  return Number.isFinite(west)
    ? [
        [west, south],
        [east, north],
      ]
    : null;
};
