/**
 * Claims tab of a vehicle detail page — the vehicle's claims under the money
 * strip derived from them, composed from the claims feature. One layout, two
 * bindings: trucks and trailers share the Figma frame and differ only in which
 * seat of the claim they scope by.
 *
 * Import from `@/widgets/vehicle-claims` only; avoid deep imports.
 */
export { VehicleClaimsTab, type VehicleClaimsTabProps } from "./ui/vehicle-claims-tab";
export { TruckClaimsTab, type TruckClaimsTabProps } from "./ui/truck-claims-tab";
export { TrailerClaimsTab, type TrailerClaimsTabProps } from "./ui/trailer-claims-tab";
