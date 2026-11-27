import type { TrailerSummaryRead } from "@/shared/api/generated/models";

export const TRAILER_BOARD_TAB_PARAM = "tab";

/**
 * `unassigned` is the historical URL value of the NO-DRIVER tab (bookmarked as
 * `?tab=unassigned`), kept as is; the organization's unassigned pool — no
 * COMPANY — is `pool`.
 */
export type TrailerBoardTabValue = "all" | "unassigned" | "inactive" | "in_transit" | "pool";

export interface TrailerBoardTab {
  value: TrailerBoardTabValue;
  label: string;
  /**
   * The querykit `filters` this tab adds, or `undefined` for "All". Merged
   * *under* the filter panel's rules, so a user filtering the same field wins.
   */
  filters?: string;
  /**
   * The count for the tab, read off a summary taken WITHOUT any tab filter —
   * or, for the pool tab, off a second summary over the pool alone (the
   * summary has no pool breakdown).
   */
  count: (
    summary: TrailerSummaryRead | undefined,
    poolSummary: TrailerSummaryRead | undefined,
  ) => number | undefined;
}

/**
 * The board's tabs — each one is only a filter on the same list call, which is
 * why they carry no state of their own beyond the `?tab=` in the URL.
 *
 * The counts come from one `/trailers/summary` taken over the panel's filters
 * alone — it already breaks the set down four ways — plus, for the pool tab,
 * one more over the pool (the summary has no pool breakdown).
 */
/** The pool clause — `company.uuid $isnull` is not supported, `in_pool` is. */
export const TRAILER_POOL_FILTER = JSON.stringify({ in_pool: { $eq: true } });

export const TRAILER_BOARD_TABS: readonly TrailerBoardTab[] = [
  {
    value: "all",
    label: "All",
    count: (summary) => summary?.total,
  },
  {
    value: "unassigned",
    label: "No driver",
    filters: JSON.stringify({ current_driver_name: { $isnull: true } }),
    count: (summary) => summary?.unassigned,
  },
  {
    value: "inactive",
    label: "Inactive",
    filters: JSON.stringify({ status: { $in: ["out_of_service", "unavailable"] } }),
    count: (summary) => summary?.inactive,
  },
  {
    value: "in_transit",
    label: "In transit",
    filters: JSON.stringify({ "telematics.motion_state": { $eq: "moving" } }),
    // `by_motion_state` omits untracked trailers entirely, so a missing key is
    // a real zero rather than "unknown".
    count: (summary) =>
      summary?.by_motion_state
        ? Number((summary.by_motion_state as Record<string, unknown>).moving ?? 0)
        : undefined,
  },
  {
    value: "pool",
    label: "Unassigned pool",
    filters: TRAILER_POOL_FILTER,
    count: (_summary, poolSummary) => poolSummary?.total,
  },
] as const;

export function isTrailerBoardTabValue(value: string | null): value is TrailerBoardTabValue {
  return TRAILER_BOARD_TABS.some((tab) => tab.value === value);
}
