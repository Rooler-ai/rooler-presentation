"use client";

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";

import { trailersTrailersQueryConfig } from "@/shared/api/generated/trailers/trailers";
import {
  mergeFiltersJson,
  rulesToFiltersParam,
  supportsFilter,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import {
  TRAILER_BOARD_TABS,
  TRAILER_BOARD_TAB_PARAM,
  TRAILER_POOL_FILTER,
  isTrailerBoardTabValue,
  type TrailerBoardTabValue,
} from "../model/board-tabs";
import { useTrailersSummaryQuery } from "./use-trailers-summary-query";

/**
 * The trailers board's tabs, with the badge counts filled in — hand the `tabs`
 * to `useTabbedTableTabs` for hrefs and `tabFilter` to `TrailersTable`.
 *
 * The counts come from a summary taken over the **panel's** filters only: that
 * one response breaks the set down four ways, so no tab needs a request of its
 * own, and every tab keeps saying how many trailers it holds even while a
 * different one is open.
 *
 * That panel-filter string is derived here and again inside `TrailersTable`.
 * Both are pure reads of the same query string rather than shared state, so
 * they cannot drift; passing one down would only trade the derivation for a
 * prop that has to be kept in sync.
 */
export function useTrailerBoardTabs() {
  const searchParams = useSearchParams();
  const raw = searchParams.get(TRAILER_BOARD_TAB_PARAM);

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "trailers",
    trailersTrailersQueryConfig,
  );
  const { rules } = useUrlFilterRules();
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  // The pool tab exists only once the backend advertises the filter — a clause
  // it drops would list every trailer under "Unassigned pool". While the config
  // loads, a `?tab=pool` deep link keeps its tab and the table holds the list
  // request (`waitForConfig`) instead of flashing "All" and fetching every
  // trailer first.
  const supportsPool = supportsFilter(queryConfig, "in_pool", "$eq");
  const pendingPool = isConfigLoading && raw === "pool";
  const keepPoolTab = supportsPool || pendingPool;
  const boardTabs = useMemo(
    () => TRAILER_BOARD_TABS.filter((tab) => tab.value !== "pool" || keepPoolTab),
    [keepPoolTab],
  );
  const activeTab: TrailerBoardTabValue =
    isTrailerBoardTabValue(raw) && boardTabs.some((tab) => tab.value === raw) ? raw : "all";

  const { data: summary } = useTrailersSummaryQuery({ filters: panelFilters });
  // The summary has no pool breakdown: the pool's count is a second summary
  // over the same panel filters with the pool clause merged in.
  const { data: poolSummary } = useTrailersSummaryQuery(
    { filters: mergeFiltersJson(TRAILER_POOL_FILTER, panelFilters) },
    { enabled: supportsPool },
  );

  const tabs = useMemo(
    () =>
      boardTabs.map((tab) => ({
        value: tab.value,
        label: tab.label,
        count: tab.count(summary, poolSummary),
      })),
    [boardTabs, summary, poolSummary],
  );

  return {
    activeTab,
    tabs,
    /** Merged UNDER the filter panel's rules by the table — see `TrailersTable`. */
    tabFilter: boardTabs.find((tab) => tab.value === activeTab)?.filters,
    /** Hold the list request: the pool tab's clause is not confirmed yet. */
    waitForConfig: pendingPool,
  };
}
