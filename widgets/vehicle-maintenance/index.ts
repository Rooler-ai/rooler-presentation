/**
 * Vehicle Maintenance tab — public API. One layout, two bindings: trucks and
 * trailers share the same Figma frame and differ only in which side of the
 * work-order / maintenance records they are filtered on.
 *
 * Import from `@/widgets/vehicle-maintenance` only; avoid deep imports.
 */
export {
  VehicleMaintenanceTab,
  type VehicleMaintenanceTabProps,
} from "./ui/vehicle-maintenance-tab";
export { TruckMaintenanceTab, type TruckMaintenanceTabProps } from "./ui/truck-maintenance-tab";
export {
  TrailerMaintenanceTab,
  type TrailerMaintenanceTabProps,
} from "./ui/trailer-maintenance-tab";
