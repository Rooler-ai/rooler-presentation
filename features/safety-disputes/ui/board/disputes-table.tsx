"use client";

import { useMemo, useState } from "react";

import { useDebouncedValue } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import {
  ButtonsGroup,
  SearchField,
  toolbarIconButtonClass,
  toolbarQuickFilterItemClass,
  useScopedRouter,
} from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import {
  type DisputesState,
  useDisputesListQuery,
  useDisputesQueryConfig,
} from "../../hooks/use-disputes-queries";
import { disputeHref } from "../../lib/dispute-display";
import { DISPUTES_SORT_FIELDS, getDisputesColumns } from "./disputes-columns";

const EMPTY_TEXT: Record<DisputesState, string> = {
  all: "No disputes yet. Open one with “New dispute”.",
  open: "No open disputes. Disputes you open from a violation or crash show up here.",
  decided: "Nothing decided yet. Won, partly won and lost disputes show up here.",
};

/**
 * The board's grid of one state (All / Open / Decided) on the standard data
 * grid (Figma 6258:102226), paged as it scrolls, under the panel's tab row.
 * Its toolbar is one row held to the right, as the frame's: search (number,
 * title, report numbers), the `query-config` quick filters and the filter
 * toggle, wrapping when the column narrows, then the settings cell. Code and
 * Status sort on the server; a row opens the dispute's page.
 */
export function DisputesTable({ state }: { state: DisputesState }) {
  const router = useScopedRouter();
  const { data: queryConfig, isLoading: isConfigLoading } = useDisputesQueryConfig();
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(DISPUTES_SORT_FIELDS);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const list = useDisputesListQuery({ state, sort: sortParam, search, filters });
  const narrowed = Boolean(search) || rules.length > 0;

  const columns = useMemo(
    () => withServerSortability(getDisputesColumns(), DISPUTES_SORT_FIELDS, queryConfig?.sortable),
    [queryConfig?.sortable],
  );

  return (
    <DataGridTable
      tableId="safety-disputes"
      autoHeight
      // The two-line rows' height, so the loading rows are the loaded ones'.
      estimatedRowHeight={55}
      toolbarVariant="bar"
      compactLayout
      flushToolbar
      columns={columns}
      data={list.rows}
      getRowId={(dispute) => dispute.uuid}
      serverSorting={{ sorting, onSortingChange }}
      enableUserColumnPinLeft
      isLoading={list.isLoading}
      fetchNextPage={() => void list.fetchNextPage()}
      hasNextPage={Boolean(list.hasNextPage)}
      isFetchingNextPage={list.isFetchingNextPage}
      onRowClick={(dispute) => router.push(disputeHref(dispute.uuid))}
      // A failed list says so above the grid; "no disputes" under it would be wrong.
      emptyState={
        list.isError ? (
          false
        ) : (
          <p className="py-8 text-center text-sm text-label-secondary">
            {narrowed ? "No disputes match these filters." : EMPTY_TEXT[state]}
          </p>
        )
      }
      // The settings gear is a cell of the right-hand group, as on Claims.
      settingsButton="custom"
      renderToolbarLeft={() => (
        // Held to the right as the frame's row; wraps rather than overflowing
        // while the rail sits beside the grid.
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            aria-label="Search disputes"
            placeholder="Number, title or report"
            className="w-60"
          />
          {/* `query-config.quick_filters`; renders nothing when it declares none. */}
          <QueryQuickFilters
            config={queryConfig}
            rules={rules}
            onChange={setRules}
            className="flex-wrap justify-end"
            itemClassName={toolbarQuickFilterItemClass}
          />
          <QueryFilterButton
            config={queryConfig}
            isLoading={isConfigLoading}
            activeCount={activeFieldCount(rules)}
            open={filtersOpen}
            onOpenChange={setFiltersOpen}
            className={toolbarIconButtonClass}
          />
        </div>
      )}
      renderToolbarRight={(_table, { settingsMenu }) => (
        // The Claims board's 36px cell, not the group's default 44px.
        <ButtonsGroup className="shrink-0 [&>button]:w-9">{settingsMenu}</ButtonsGroup>
      )}
      renderBeforeBody={
        <>
          <QueryFilterError
            isError={list.isError}
            error={list.error}
            fallback="Couldn't load the disputes"
            onRetry={() => void list.refetch()}
            isRetrying={list.isFetching}
          />
          <QueryFilterPanel
            config={queryConfig}
            rules={rules}
            onChange={setRules}
            open={filtersOpen}
            onClose={() => setFiltersOpen(false)}
          />
        </>
      }
    />
  );
}
