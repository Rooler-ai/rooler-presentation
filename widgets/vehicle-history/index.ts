/**
 * History tab of a vehicle detail page — the vehicle's company periods
 * (which company it belonged to, when) over its driver episodes (pickup →
 * drop-off) and the photos taken at each hand-over. One layout, two
 * bindings: trucks and trailers share the Figma frame and differ only in
 * which routes their periods and episodes come from.
 *
 * Import from `@/widgets/vehicle-history` only; avoid deep imports.
 */
export { VehicleHistoryTab, type VehicleHistoryTabProps } from "./ui/vehicle-history-tab";
export {
  CompanyAssignmentsTable,
  type CompanyAssignmentPeriod,
  type CompanyAssignmentsTableProps,
} from "./ui/company-assignments-table";
export { TruckHistoryTab, type TruckHistoryTabProps } from "./ui/truck-history-tab";
export { TrailerHistoryTab, type TrailerHistoryTabProps } from "./ui/trailer-history-tab";
