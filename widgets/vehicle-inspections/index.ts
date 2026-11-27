/**
 * Inspections tab of a vehicle detail page — the vehicle's inspections with a
 * KPI strip read from the backend's vehicle-inspection-summary aggregate. One
 * layout, two bindings: trucks and trailers share the Figma frame and differ
 * only in which seat of the inspection they scope by.
 *
 * Import from `@/widgets/vehicle-inspections` only; avoid deep imports.
 */
export {
  VehicleInspectionsTab,
  type VehicleInspectionsTabProps,
} from "./ui/vehicle-inspections-tab";
export { TruckInspectionsTab, type TruckInspectionsTabProps } from "./ui/truck-inspections-tab";
export {
  TrailerInspectionsTab,
  type TrailerInspectionsTabProps,
} from "./ui/trailer-inspections-tab";
export { buildInspectionKpis, type InspectionKpiCards } from "./model/inspection-kpis";
export { TruckCloseOutNotice } from "./ui/truck-close-out-notice";
