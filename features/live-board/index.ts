/**
 * Live board feature — public API.
 * Import from `@/features/live-board` only; avoid deep imports from inside the folder.
 */
export { LiveBoardTable, type LiveBoardTableProps } from "./ui/live-board-table";
/** The Merged Board week pane's Totals / Reach columns — the injected cell draws its rows' at these widths. */
export {
  WEEK_REACH_COL as WEEK_PANE_REACH_COL,
  WEEK_TOTALS_COL as WEEK_PANE_TOTALS_COL,
} from "./ui/columns/week-scroller";
export type {
  DispatchChatCell,
  DispatchChatCellProps,
  EmailForLoad,
  LiveBoardGetColumnsOptions,
  LiveBoardIntegrationCellProps,
  LiveBoardIntegrationRailColumn,
  TelegramUnreadForEntityIds,
  WeekEventsCell,
  WeekEventsCellProps,
} from "./ui";
export {
  buildLiveBoardIntegrationRail,
  DEFAULT_LIVE_BOARD_INTEGRATION_RAIL,
  LIVE_BOARD_INTEGRATION_COL_WIDTH,
} from "./ui";
export { LiveBoardStats, type LiveBoardStatsProps } from "./ui/live-board-stats";
export {
  useLiveBoardQuery,
  useInfiniteLiveBoardQuery,
  useChangeLiveBoardStatusMutation,
  useSyncEmailAttributesFromLiveBoard,
  useEmailGrants,
  useLiveBoardStatsQuery,
  type LiveBoardQueryParams,
  type InfiniteLiveBoardQueryParams,
} from "./hooks";
export {
  formatETA,
  formatMiles,
  LIVE_BOARD_DEFAULT_LIMIT,
  LIVE_BOARD_LIMIT_OPTIONS,
  mapLiveBoardListResponseToTableData,
  STATUS_CONFIG,
  getStatusInfo,
  type Dispatch,
  type ReservedLoad,
  type Waypoint,
  type LiveBoardTableQueryData,
  type StatusConfigEntry,
} from "./model";
export { liveBoardApi, liveBoardKeys } from "./api";
export { useLiveBoardRealtime } from "./realtime";
export { getLiveBoardEntriesFromCache } from "./lib";
// Re-export the API shape so cross-feature consumers (chat ↔ email
// relationship helpers, widgets, tests) stay on one import surface
// instead of deep-reaching into `./model/types`.
export type { LiveBoardEntry } from "./model/types";
