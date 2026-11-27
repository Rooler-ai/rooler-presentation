"use client";

import React, { useMemo, useState } from "react";
import { ArrowLeftRight, Plus } from "lucide-react";

import type { ExportQuery } from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  useQueryConfig,
  useUrlFilterRules,
  mergeFiltersJson,
  rulesToFiltersParam,
  type FilterFieldOption,
} from "@/shared/ui/query-filters";
import { loadsLoadsQueryConfig } from "@/shared/api/generated/loads/loads";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { useScopeKey } from "@/shared/tenancy";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { getLoadColumns } from "./columns";
import { LOAD_FILTER_LABELS } from "../model/filter-labels";
import { LOAD_STATUS_CONFIG } from "../model/status-config";
import { useInfiniteLoadsQuery, useLoadsSummaryQuery } from "../hooks";
import { LoadsSummaryBar } from "./loads-summary-bar";
import { useLoadsRealtime } from "../realtime";
import {
  buildLoadFieldFilter,
  buildLoadTabFilter,
  type LoadTabFieldFilter,
} from "../lib/tab-status-filter";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import {
  COMPANY_COLUMN_ID,
  COMPANY_SORT_FIELD,
  SearchField,
  copyToClipboardWithToast,
  toolbarIconButtonClass,
  useScopedRouter,
  useShowCompanyColumn,
} from "@/shared/ui";

/**
 * Fields the board owns through another control, kept out of the toolbar's
 * quick filters: the tabs above the table already write `effective_status`, and
 * two controls over one filter contradict each other. It stays available in the
 * panel, where it reads as a chip alongside the tab.
 */
const LOADS_QUICK_FILTER_EXCLUDE = ["effective_status"];

/** column.id → backend sort field; пересекается с `query-config.sortable`. */
const LOADS_SORT_FIELDS: SortFieldMap = {
  loadNumber: "load_number",
  status: "effective_status",
  [COMPANY_COLUMN_ID]: COMPANY_SORT_FIELD,
  rate: "rate",
  createdAt: "created_at",
  updatedAt: "updated_at",
};

/**
 * Newest first until the user sorts a column. Server-side ordering is the
 * correct home for it: it orders the whole board, not just the pages scrolled
 * so far. Gated on `query-config.sortable` so an unsupported clause is never
 * sent.
 */
const DEFAULT_LOADS_SORT = "created_at:desc";

/**
 * Enum presentation per field — reuses the table's status config so the filter
 * list and chips show the same labels + colored dots as the Status column.
 */
const LOADS_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  effective_status: LOAD_STATUS_CONFIG.map((s) => ({
    value: s.value,
    label: s.label,
    dotColor: s.color,
  })),
};

export interface LoadsTableProps {
  /** Override URL opener for load detail — caller is expected to render the sheet. */
  onOpenLoad?: (loadId: string) => void;
  onOpenBroker?: (brokerId: string) => void;
  /** Page size for the infinite query. */
  limit?: number;
  /** Optional "switch to dispatch view" button on the right. */
  onSwitchView?: () => void;
  /**
   * `effective_status` pinned by the page (the Load management tabs), merged
   * with whatever the user set in the filter panel — the panel wins on a key
   * conflict, so an explicit Status filter overrides the tab.
   */
  statusFilter?: string | null;
  /**
   * Extra one-clause filter pinned by a non-status tab (Unpaid / My loads,
   * QF-8) — merged the same way as `statusFilter`, panel wins on conflict.
   */
  extraFilter?: LoadTabFieldFilter | null;
  /** Задаётся в `app/` — обёртка тулбара (например command bar с табами секции). */
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
  /**
   * Draw the totals strip below the grid, matching the live-board page's
   * stats row. Off by default: an embedded host shows a slice of the board,
   * and fleet-wide money over it would read as that slice's.
   */
  showSummary?: boolean;
  /**
   * Export the checked loads — their uuids only, never the board query, so the
   * file is exactly what the user ticked even after the filters changed under
   * the selection. Surfaced on the toolbar Export button.
   */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /**
   * Export the board: `query` is its current list request (tab + panel filters,
   * search, sort) so the file matches the rows on screen, `rowCount` their total.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
}

function LoadsTable({
  onOpenLoad: onOpenLoadProp,
  onOpenBroker: onOpenBrokerProp,
  limit = 50,
  onSwitchView,
  statusFilter = null,
  extraFilter = null,
  renderToolbar,
  showSummary = false,
  onExport,
  onExportAll,
  isExportDisabled,
}: LoadsTableProps) {
  const router = useScopedRouter();
  const scopeKey = useScopeKey();
  const canCreateLoad = useCan(PERMISSIONS.LOAD_CREATE);

  // Subscribe to WS events for real-time cache invalidation
  useLoadsRealtime(scopeKey);

  // ------------------------------------------------------------------ filters
  // ── Server-side filters from query-config (URL-synced). ─────────────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "loads",
    loadsLoadsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const userFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(LOADS_SORT_FIELDS);

  // Server-side search across the load's searchable fields, debounced so a
  // keystroke isn't a request.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim()) || undefined;

  const tabFilter = useMemo(
    () =>
      mergeFiltersJson(
        buildLoadTabFilter(statusFilter, queryConfig),
        buildLoadFieldFilter(extraFilter, queryConfig),
      ),
    [statusFilter, extraFilter, queryConfig],
  );

  // Panel wins on a key conflict: an explicit Status filter overrides the tab.
  const serverFilters = useMemo(
    () => mergeFiltersJson(tabFilter, userFilters),
    [tabFilter, userFilters],
  );

  const effectiveSort = useMemo(() => {
    if (sortParam) return sortParam;
    return queryConfig?.sortable?.includes("created_at") ? DEFAULT_LOADS_SORT : undefined;
  }, [sortParam, queryConfig?.sortable]);

  // -------------------------------------------------------------- loads query
  // Every tab — All, Unassigned, Dispatched, Enroute, Completed — is this one
  // endpoint under a different `effective_status` clause.
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteLoadsQuery({
    limit,
    filters: serverFilters,
    search,
    sort: effectiveSort,
  });

  /* Export sends the same request the list just made (minus paging) so the
     file holds exactly the loads on screen — every tab is a filter clause on
     this one endpoint, so the tab travels with it too. Nothing else goes to
     `params`: the board sends neither `mine` nor `include`. */
  const exportQuery = useMemo<ExportQuery>(
    () => ({
      filters: serverFilters ?? null,
      search: search ?? null,
      sort: effectiveSort ?? null,
    }),
    [serverFilters, search, effectiveSort],
  );

  /* Once the user narrows the board (panel filters or search) the Export button
     and dialog say how many loads the file will hold — the list's server total,
     not the pages fetched so far. A tab alone is not "narrowed": every tab but
     All would otherwise wear a permanent badge. `null` while the narrowed list
     is still loading — the grid must not mistake that for "not narrowed". */
  const isNarrowedByUser = rules.length > 0 || Boolean(search);
  const exportRowCount = isNarrowedByUser ? (data?.pagination.total ?? null) : undefined;

  /* The same `filters` and search the list just used — the endpoint only agrees
     with the table when it receives them unchanged. Sort and pagination are
     meaningless to an aggregate and are not sent. */
  const { data: summary, isLoading: isSummaryLoading } = useLoadsSummaryQuery(
    { filters: serverFilters, search },
    { enabled: showSummary },
  );

  /* Rows are keyed by uuid (so a selection survives a filter change), and an
     offset-paged list can hand the same load back on two pages when realtime
     inserts shift the window. Keep the first copy: two rows with one id would
     collide as React keys and tick together. */
  const rows = useMemo(() => {
    const seen = new Set<string>();
    return (data?.rows ?? []).filter((row) => {
      if (seen.has(row.uuid)) return false;
      seen.add(row.uuid);
      return true;
    });
  }, [data?.rows]);

  // ------------------------------------------------------------ URL openers
  const {
    onOpenLoad: builtInOpenLoad,
    onOpenBroker: builtInOpenBroker,
    truckPageHref,
    onOpenTrailer,
  } = useEntityDetailUrlOpeners();

  const onOpenLoad = onOpenLoadProp ?? builtInOpenLoad;
  const onOpenBroker = onOpenBrokerProp ?? builtInOpenBroker;

  // ------------------------------------------------------------ column setup
  const actions = useMemo(
    () => ({
      onOpenLoad,
      onOpenBroker,
      truckPageHref,
      onOpenTrailer,
      onCopyText: (text: string, title: string) => copyToClipboardWithToast(text, title),
    }),
    [onOpenLoad, onOpenBroker, truckPageHref, onOpenTrailer],
  );

  /* The Company column follows the header picker: `?company=` changes by a
     shallow replace (no remount), so the flag is a memo dependency. */
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(
    () =>
      withServerSortability(
        getLoadColumns(actions, { showCompany }),
        LOADS_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [actions, showCompany, queryConfig?.sortable],
  );

  /* The Filters button leads the left cluster, ahead of the pickup / delivery
     quick filters; search sits on the right, before export, settings and the
     primary action. */
  const toolbarFilterButton = (
    <QueryFilterButton
      config={queryConfig}
      isLoading={isConfigLoading}
      activeCount={activeFieldCount(rules)}
      open={filtersOpen}
      onOpenChange={setFiltersOpen}
      className={toolbarIconButtonClass}
    />
  );

  /* The board's own quick filters, straight from `query-config.quick_filters`
     — pickup and delivery appointment windows. They edit the same URL-synced
     rules as the panel, so a pick here also shows up as a chip. */
  const quickFilters = (
    <QueryQuickFilters
      config={queryConfig}
      rules={rules}
      onChange={setRules}
      options={LOADS_FILTER_OPTIONS}
      labels={LOAD_FILTER_LABELS}
      exclude={LOADS_QUICK_FILTER_EXCLUDE}
    />
  );

  const newLoadButton = canCreateLoad ? (
    <Button
      type="button"
      className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
      onClick={() => router.push("/loads/create")}
    >
      <Plus className="mr-1.5 size-4" />
      <span className="hidden sm:inline">New load</span>
      <span className="sm:hidden">New</span>
    </Button>
  ) : null;

  // ================================================================= render
  // `flex-1`, not `h-full`: the host sizes this with flex, like the tolls and
  // drivers tables — a percentage height would need a definite one to resolve.
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load loads"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      {/* The summary strip is its own card under the grid, so it needs the page's
          own 16px rhythm between them — flush, the two borders read as one
          table that grew a footer. */}
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <DataGridTable
          tableId="loads-table-main"
          columns={columns}
          data={rows}
          enableUserColumnPinLeft
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          enableSelection
          toolbarVariant="bar"
          renderToolbar={renderToolbar}
          // Rows are keyed by uuid so a selection survives a filter change; the
          // ids the grid hands back are therefore the uuids, hidden rows included.
          getRowId={(row) => row.uuid}
          onExport={
            onExport
              ? (selected, filters, selectedRowIds) =>
                  onExport(selectedRowIds ?? selected.map((s) => s.uuid), filters)
              : undefined
          }
          onExportAll={onExportAll}
          exportQuery={exportQuery}
          exportRowCount={exportRowCount}
          exportSelectionViaToolbar
          isExportDisabled={isExportDisabled}
          flushToolbar
          renderToolbarRight={() => (
            <div className="flex items-center gap-2">
              <SearchField
                value={searchInput}
                onChange={setSearchInput}
                aria-label="Search loads"
                className="w-[240px]"
              />
              {onSwitchView ? (
                <TooltipProvider delayDuration={0}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-9 shrink-0 cursor-pointer"
                        onClick={onSwitchView}
                        aria-label="Switch view"
                      >
                        <ArrowLeftRight size={16} />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent className="dark px-2 py-1 text-xs" showArrow>
                      Switch view
                      <kbd className="ml-1 text-[10px] opacity-70">⌘⇧V</kbd>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ) : null}
            </div>
          )}
          renderToolbarLeft={() => (
            <div className="flex items-center gap-2">
              {toolbarFilterButton}
              {quickFilters}
            </div>
          )}
          renderToolbarAfterSettings={newLoadButton}
          renderBeforeBody={
            <>
              <QueryFilterPanel
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                options={LOADS_FILTER_OPTIONS}
                labels={LOAD_FILTER_LABELS}
                open={filtersOpen}
              />
            </>
          }
          /* No toolbar sort control: the columns carry it (`serverSorting` +
             `withServerSortability` above). */
          serverSorting={{ sorting, onSortingChange }}
        />
        {showSummary ? <LoadsSummaryBar summary={summary} isLoading={isSummaryLoading} /> : null}
      </div>
    </div>
  );
}

export { LoadsTable };
export default React.memo(LoadsTable);
