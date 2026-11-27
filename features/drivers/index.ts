/**
 * Drivers feature — public API.
 * Import from `@/features/drivers` only; avoid deep imports from inside the folder.
 */
export { DriversTable, type DriversTableProps } from "./ui/drivers-table";
export {
  DriverDetailPageView,
  type DriverDetailPageViewProps,
  ResetDriverPasswordMenuItem,
  ResetDriverPasswordDialog,
} from "./ui/detail-page";
export {
  useDriversQuery,
  useDriverDetailQuery,
  useDriverVehicleHistoryQuery,
  useDriverActiveContractQuery,
  useDriverFuelCardQuery,
  useCreateDriverMutation,
  useUpdateDriverMutation,
  useResetDriverPasswordMutation,
  useDriverLastEmploymentQuery,
  useRehireDriverMutation,
  useDriverEmploymentsQuery,
  type DriverEmploymentsParams,
  useDriverAssignmentMutations,
  type DriversQueryParams,
} from "./hooks";
export {
  mapApiDriverToRow,
  DRIVER_STATUS_CONFIG,
  EMPLOYMENT_STATUS_OPTIONS,
  getDriverStatusInfo,
  type DriverRow,
  type DriverStatusEntry,
} from "./model";
// The referrals table is keyed by the person's user uuid, so the vendor HR
// tab (widgets/vendor-hr) reuses it.
export { HrReferralsTable } from "./ui/detail-page/hr/driver-hr-tables";
export { driversKeys } from "./api";
export { useDriversRealtime } from "./realtime/use-drivers-realtime";
export { DRIVER_EXPORT_COLUMNS } from "./lib/export-columns";
export { formatDriverUserName, formatCoDriverName } from "./lib/co-driver";
export {
  createDriverFormValuesToRequest,
  type CreateCompanyTarget,
} from "./lib/create-driver-form-mapper";
export { driverSlotExtras } from "./ui/detail-page/documents/driver-slot-document-request";
