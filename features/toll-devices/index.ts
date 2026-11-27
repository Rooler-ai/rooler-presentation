/**
 * Toll devices feature — public API. The transponder registry behind toll
 * matching: tags are matched before plates, so a device registered here is what
 * keeps a crossing attributed to the right truck.
 * Import from `@/features/toll-devices` only; avoid deep imports.
 */
export {
  TollDevicesTable,
  TollDeviceDetail,
  type TollDeviceDetailProps,
  TollDeviceStatusBadge,
  TollDeviceAssignmentHistory,
  TollDeviceAssignmentTable,
  type TollDeviceAssignmentTableProps,
} from "./ui";
export {
  useInfiniteTollDevicesQuery,
  useTollDeviceDetailQuery,
  useTollDeviceAssignmentsQuery,
  type TollDeviceAssignmentScope,
  type TollDevicesQueryParams,
} from "./hooks";
export {
  TOLL_DEVICE_PROVIDER_LABELS,
  TOLL_DEVICE_STATUS_LABELS,
  TOLL_DEVICE_STATUS_VALUES,
} from "./model/labels";
export { tollDeviceKeys } from "./api/query-keys";
