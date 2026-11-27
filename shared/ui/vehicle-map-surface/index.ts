/**
 * Bare Mapbox surface with a vehicle's live-position pin — shared by the truck
 * and trailer detail pages. Import the lazy entry: it keeps `react-map-gl` and
 * `mapbox-gl.css` out of eagerly-loaded chunks.
 */
export { VehicleMapSurface } from "./vehicle-map-surface.lazy";
export { MapShieldMarker } from "./map-shield-marker";
export { MapVehicleMarker, type MapVehicleMarkerProps } from "./map-vehicle-marker";
export { MapLocationMarker } from "./map-location-marker";
export { MapRepairMarker } from "./map-repair-marker";
export type { VehicleMapSurfaceProps } from "./vehicle-map-surface";
export { RouteMapSurface } from "./route-map-surface.lazy";
export type { RouteMapPoint, RouteMapSurfaceProps } from "./route-map-surface";
export {
  BasemapTabs,
  basemapStyle,
  useBasemap,
  type Basemap,
  type BasemapTabsProps,
} from "./basemap";
