export { MaintenanceBoard, type MaintenanceBoardProps } from "./ui/maintenance-board";
export type { MaintenanceRow } from "./model/maintenance-row";
// Scoped consumers (truck detail Maintenance tab) compose their own compact
// table from these instead of the full board.
export {
  useInfiniteMaintenanceQuery,
  type MaintenanceQueryParams,
} from "./hooks/use-maintenance-query";
export { getMaintenanceColumns, type MaintenanceColumnActions } from "./ui/columns";
export {
  MaintenanceDetailPageView,
  type MaintenanceDetailPageViewProps,
} from "./ui/detail/maintenance-detail-page-view";
