/**
 * Trailers feature — public API.
 * Import from `@/features/trailers` only; avoid deep imports.
 */
export { TrailersTable, type TrailersTableProps } from "./ui/trailers-table";
export { TrailersSummaryBar, type TrailersSummaryBarProps } from "./ui/trailers-summary-bar";
export {
  TrailerDetailPageView,
  type TrailerDetailPageViewProps,
  TRAILER_DETAIL_TABS,
  TRAILER_DETAIL_TAB_PARAM,
  isTrailerDetailTabValue,
  type TrailerDetailTabValue,
} from "./ui/detail-page";
export {
  useTrailersQuery,
  useTrailersSummaryQuery,
  type UseTrailersSummaryQueryParams,
  useTrailerBoardTabs,
  useTrailerDetailQuery,
  useTrailerOwnershipQuery,
  useTrailerFinanceQuery,
  useTrailerInsuranceCoveragesQuery,
  useTrailerVehicleHistoryQuery,
  type TrailerVehicleHistoryParams,
  useTrailerAssignmentsQuery,
  type TrailerAssignmentsParams,
  useTrailerAssignmentMutations,
  useCreateTrailerMutation,
  useUpdateTrailerMutation,
  useUploadTrailerImageMutation,
  useDeleteTrailerImageMutation,
  type TrailersQueryParams,
} from "./hooks";
export {
  mapApiTrailerToRow,
  TRAILER_BOARD_TABS,
  TRAILER_BOARD_TAB_PARAM,
  isTrailerBoardTabValue,
  type TrailerBoardTab,
  type TrailerBoardTabValue,
  TRAILER_STATUS_CONFIG,
  getTrailerStatusColor,
  labelToApiStatus,
  type TrailerRow,
  type StatusEntry,
} from "./model";
export { trailersKeys } from "./api";
export { useTrailersRealtime } from "./realtime/use-trailers-realtime";
export { TRAILER_EXPORT_COLUMNS } from "./lib/export-columns";
export { formatTrailerAging } from "./lib/aging";
export {
  createTrailerFormValuesToRequest,
  type CreateCompanyTarget,
} from "./lib/create-trailer-form-mapper";
