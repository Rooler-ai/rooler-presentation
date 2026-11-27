/**
 * Dispatchers feature — the list and detail UI. Dispatcher READ primitives
 * (queries, api wrapper, row model, status config) live at
 * `@/entities/dispatcher`.
 */
export { DispatchersTable, type DispatchersTableProps } from "./ui/dispatchers-table";
export { DispatcherDetailPageView, type DispatcherDetailPageViewProps } from "./ui/detail-page";

// The reporting month the whole detail page follows (`?period=YYYY-MM`) and the
// key factory for its gross-board reads — the scoped board widget shares both,
// so the page's sections can never disagree about the period or the cache.
export { useDispatcherPeriod, DISPATCHER_PERIOD_PARAM } from "./hooks";
export { dispatcherGrossKeys } from "./api/query-keys";
export type { DispatcherPeriod } from "./model/period";
