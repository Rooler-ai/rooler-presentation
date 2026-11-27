/**
 * Trucks feature — public API.
 * Import from `@/features/trucks` only; avoid deep imports.
 */
export { TrucksTable, type TrucksTableProps, type TruckTabFilter } from "./ui/trucks-table";
export {
  TruckDetailPageView,
  type TruckDetailPageViewProps,
  TRUCK_DETAIL_TABS,
  TRUCK_DETAIL_TAB_PARAM,
  isTruckDetailTabValue,
  type TruckDetailTabValue,
} from "./ui/detail-page";
export {
  useTrucksQuery,
  useTruckDetailQuery,
  useTruckFinanceQuery,
  useTruckInsuranceCoveragesQuery,
  useTruckFuelCardQuery,
  useTruckTollDeviceQuery,
  useTruckVehicleHistoryQuery,
  type TruckVehicleHistoryParams,
  useTruckAssignmentsQuery,
  type TruckAssignmentsParams,
  useTruckAssignmentMutations,
  useCreateTruckMutation,
  useUpdateTruckMutation,
  useUploadTruckImageMutation,
  useDeleteTruckImageMutation,
  type TrucksQueryParams,
} from "./hooks";
export {
  mapApiTruckToRow,
  TRUCK_STATUS_CONFIG,
  getTruckStatusColor,
  labelToApiStatus,
  type TruckRow,
  type StatusEntry,
} from "./model";
export { trucksKeys } from "./api";
export { useTrucksRealtime } from "./realtime/use-trucks-realtime";
export { TRUCK_EXPORT_COLUMNS } from "./lib/export-columns";
export {
  createTruckFormValuesToRequest,
  type CreateCompanyTarget,
} from "./lib/create-truck-form-mapper";
export { BindersTable } from "./ui/binders/binders-table";
