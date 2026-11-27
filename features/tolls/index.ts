/**
 * Tolls feature — public API. Provider toll crossings (Bestpass / PrePass)
 * matched to a truck by plate, then charged back to a driver's balance.
 * Import from `@/features/tolls` only; avoid deep imports.
 */
export { TollsTable, TollAttributionBadge, TollChargebackBadge, type TollsTableProps } from "./ui";
export {
  useAssignTollMutation,
  useInfiniteTollsQuery,
  useTollDetailQuery,
  type TollsQueryParams,
} from "./hooks";
export {
  TOLL_CHARGEBACK_LABELS,
  TOLL_PROVIDER_LABELS,
  TOLL_VIEWS,
  TOLL_VIEW_ORDER,
  isTollAttributed,
  isTollUnassigned,
  parseTollView,
  tollAttributionState,
  tollChargebackState,
  type TollAttributionState,
  type TollChargebackState,
  type TollView,
} from "./model/labels";
export { tollKeys } from "./api/query-keys";
export { describeToll } from "./lib/formatters";
