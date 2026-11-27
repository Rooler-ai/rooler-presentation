/**
 * Vehicle PTI tab — public API. One layout, two bindings: trucks and trailers
 * share the same Figma frame and differ only in which occurrence scope they
 * ask the API for.
 *
 * Import from `@/widgets/vehicle-pti` only; avoid deep imports.
 */
export { VehiclePtiTab, type VehiclePtiTabProps } from "./ui/vehicle-pti-tab";
export { TruckPtiTab, type TruckPtiTabProps } from "./ui/truck-pti-tab";
export { TrailerPtiTab, type TrailerPtiTabProps } from "./ui/trailer-pti-tab";
