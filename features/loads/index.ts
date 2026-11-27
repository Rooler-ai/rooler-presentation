/**
 * Loads feature — public API.
 * Import from `@/features/loads` only; avoid deep imports from inside the folder.
 *
 * Feature-sliced loads module mirroring `features/live-board`.
 */
export { LoadsTable, type LoadsTableProps } from "./ui/loads-table";
export { LoadsSummaryBar, type LoadsSummaryBarProps } from "./ui/loads-summary-bar";
export { MyLoadTasksTable } from "./ui/my-load-tasks/my-load-tasks-table";
export { LoadDetailsPage, type LoadDetailsPageProps } from "./ui/load-details/load-details-page";
export { LoadRoutingPage, type LoadRoutingPageProps } from "./ui/routing/load-routing-page";
export { getLoadColumns, type LoadColumnActions, type LoadColumnsOptions } from "./ui/columns";
export {
  useInfiniteLoadsQuery,
  useInfiniteArAvailableLoadsQuery,
  useLoadsQuery,
  useLoadDetailQuery,
  useLoadArQuery,
  useCreateLoadMutation,
  useCreateLoadAutoMutation,
  useCreateLoadsBatchMutation,
  type UseLoadsQueryParams,
  type UseArAvailableLoadsQueryParams,
} from "./hooks";
export {
  formatRate,
  formatMiles,
  formatRpm,
  formatShortDate,
  mapApiLoadToLoadRow,
  mapLoadsListResponseToTableData,
  formatWaypointPlace,
  toLoadRowTags,
  toLoadStop,
  LOAD_FILTER_LABELS,
  LOAD_STATUS_CONFIG,
  getEffectiveLoadStatus,
  getLoadStatusInfo,
  type LoadRow,
  type LoadRowDriver,
  type LoadRowTag,
  type LoadStop,
  type LoadsTableQueryData,
  type LoadStatusConfigEntry,
} from "./model";
export {
  loadsApi,
  loadsKeys,
  listLoads,
  getLoadDetail,
  createLoad,
  createLoadAuto,
  type LoadsListParams,
  type LoadsListResponse,
  type LoadsFilterKey,
  type CreateLoadRequest,
  type CreateLoadAutoRequest,
} from "./api";
export { useLoadsRealtime } from "./realtime";
export {
  buildLoadFieldFilter,
  buildLoadTabFilter,
  LOAD_TAB_FILTER_FIELD,
  type LoadTabFieldFilter,
} from "./lib/tab-status-filter";
export { useMyDispatcherUuid, NO_DISPATCHER_UUID } from "./hooks/use-my-dispatcher-uuid";
export { buildLoadDriverFilter, LOAD_DRIVER_FILTER_FIELDS } from "./lib/driver-loads-filter";
export { LOADS_EXPORT_COLUMNS } from "./lib/export-columns";
export {
  getArAvailableLoadColumns,
  type ArAvailableLoadColumnActions,
} from "./ui/columns/ar-available-load-columns";
export {
  mapArAvailableLoadToRow,
  formatArWaypointPlace,
  summarizeArLoadFolders,
  folderAccentClass,
  downloadArLoadFile,
  type ArAvailableLoadRow,
  type ArLoadFileSummary,
  type ArLoadTagSummary,
  type ArLoadFolderSummary,
  type ArLoadStop,
} from "./model/ar-available-load";
