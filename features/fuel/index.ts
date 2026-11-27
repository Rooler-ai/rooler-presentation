/**
 * Fuel feature — public API.
 * Import from `@/features/fuel` only; avoid deep imports.
 */
export { FuelStopsTable, type FuelStopsTableProps } from "./ui/fuel-stops-table";
export { AddFuelStopButton } from "./ui/add-fuel-stop-button";
export { FuelStopFormDialog, type FuelStopFormDialogProps } from "./ui/fuel-stop-form-dialog";
export { FuelRouteMap } from "./ui/fuel-route-map.lazy";
export type { FuelRouteMapProps } from "./ui/fuel-route-map";
export {
  useInfiniteFuelStopsQuery,
  usePlanFuelRouteMutation,
  type FuelStopsQueryParams,
} from "./hooks";
export {
  mapFuelStopToRow,
  mapRouteStopToRow,
  type FuelStopRow,
  type FuelStop,
  type FuelRouteRequest,
  type FuelRouteResponse,
  type FuelRouteAllStop,
} from "./model";
export { fuelApi, fuelKeys } from "./api";
export { FUEL_STOP_EXPORT_COLUMNS } from "./lib/export-columns";
