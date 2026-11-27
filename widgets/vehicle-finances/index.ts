/**
 * Vehicle Finances tab — public API. One layout, two bindings: trucks and
 * trailers share the same Figma frame, and differ only in where their
 * ownership and finance records are read from.
 *
 * Import from `@/widgets/vehicle-finances` only; avoid deep imports.
 */
export { VehicleFinancesTab, type VehicleFinancesTabProps } from "./ui/vehicle-finances-tab";
export { TruckFinancesTab, type TruckFinancesTabProps } from "./ui/truck-finances-tab";
export { TrailerFinancesTab, type TrailerFinancesTabProps } from "./ui/trailer-finances-tab";
