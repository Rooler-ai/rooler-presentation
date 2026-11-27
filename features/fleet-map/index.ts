/**
 * Fleet map feature — public API (`/fleet/map`, docs/tasks/fleet-map.md).
 * Import from `@/features/fleet-map` only; avoid deep imports.
 */
export { FleetMapView } from "./ui";
export { fleetMapKeys } from "./api";
export {
  FLEET_STATUS_CONFIG,
  type FleetVehicle,
  type FleetVehicleDetail,
  type FleetVehicleStatus,
} from "./model";
