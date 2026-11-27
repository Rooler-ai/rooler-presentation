"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { getApiErrorMessage } from "@/shared/lib/errors";

import React, { useCallback, useMemo, useState } from "react";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Plus } from "lucide-react";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  activeFieldCount,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  mergeFiltersJson,
  supportsFilter,
  useQueryConfig,
  useUrlFilterRules,
  rulesToFiltersParam,
  type FilterFieldOption,
} from "@/shared/ui/query-filters";
import { trucksTrucksQueryConfig } from "@/shared/api/generated/trucks/trucks";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { TrucksSummaryBar } from "./trucks-summary-bar";
import { TRUCK_STATUS_CONFIG } from "../model/status-config";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { useInfiniteTrucksQuery } from "../hooks/use-trucks-query";
import { useUpdateTruckMutation } from "../hooks/use-truck-mutations";
import { getTruckColumns } from "./columns";
import type { ExportQuery, TruckStatus } from "@/shared/api/generated/models";
import {
  COMPANY_COLUMN_ID,
  COMPANY_SORT_FIELD,
  ScopedLink,
  SearchField,
  toolbarIconButtonClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import { useScopeKey } from "@/shared/tenancy";
import { useTrucksRealtime } from "../realtime/use-trucks-realtime";
import type { TruckRow } from "../model/truck";

/**
 * Backend quick filters kept off the toolbar (all stay in the panel): `status`
 * is the page's Show dropdown — two controls over one filter contradict each
 * other — and ELD connection / Fleet manager are not wanted up front.
 */
const TRUCKS_QUICK_FILTER_EXCLUDE = ["status", "telematics.gateway_status", "fleet_manager.uuid"];

/** The Driver picker (assigned drivers, `$in`) — first after the Filters button. */
const TRUCKS_QUICK_FILTER_INCLUDE = [{ field: "assigned_drivers.uuid" }];

/** column.id → backend sort field; пересекается с `query-config.sortable`. */
const TRUCK_SORT_FIELDS: SortFieldMap = {
  truckNumber: "truck_number",
  make: "make",
  model: "model",
  year: "year",
  vin: "vin",
  odometer: "current_odometer",
  currentLocation: "current_location",
  motionState: "telematics.motion_state",
  motionDuration: "telematics.motion_duration",
  status: "status",
  lastUpdatedAt: "updated_at",
  [COMPANY_COLUMN_ID]: COMPANY_SORT_FIELD,
};

/** One querykit clause per field — what a page tab pins (`{ status: { $eq: "in_use" } }`). */
export type TruckTabFilter = Record<string, Record<string, unknown>>;

/** Статусы в фильтре — те же подписи и цветные точки, что в колонке Status. */
const TRUCK_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  status: TRUCK_STATUS_CONFIG.map((s) => ({
    value: s.apiValue,
    label: s.label,
    dotColor: s.color,
  })),
};

/** 36px square icon buttons of the design-refresh toolbar. */

export interface TrucksTableProps {
  /** Where the "Add truck" CTA goes — the create wizard's route. */
  newTruckHref: string;
  /**
   * The clause the page's category tabs pin (QF-15: a `status`; the pool tab:
   * `in_pool`), merged with the filter panel — the panel wins on a key
   * conflict, same as the load board. A clause is only sent once
   * query-config confirms its field and operator.
   */
  tabFilter?: TruckTabFilter | null;
  /** The inline action of a pool row (the page's Assign), beside its Unassigned pill. */
  renderPoolAction?: (row: TruckRow) => React.ReactNode;
  /** Обёртка тулбара (например command bar с табами категорий). */
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
  /**
   * Export the checked trucks — their uuids only, never the board query, so the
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
  /** Extra toolbar-end content (e.g. the import button) — renders right before Export. */
  renderToolbarEnd?: React.ReactNode;
  /** Toolbar-start content before the quick filters (the page's Show dropdown). */
  renderToolbarStart?: React.ReactNode;
}

export function TrucksTable({
  newTruckHref,
  tabFilter = null,
  renderToolbar,
  onExport,
  onExportAll,
  isExportDisabled,
  renderToolbarEnd,
  renderToolbarStart,
  renderPoolAction,
}: TrucksTableProps) {
  const canCreateTruck = useCan(PERMISSIONS.TRUCK_CREATE);
  const showCompany = useShowCompanyColumn();

  // Assign / unassign / transfer and pool moves refetch the list (Pattern A).
  useTrucksRealtime(useScopeKey());

  // Trucks are the subject of this table, not a passing reference, so the
  // number links to the full detail page rather than opening the `?truck=`
  // drawer other tables still use. `?from=` brings the back arrow back to this
  // list as filtered.
  const { truckPageHref } = useEntityDetailUrlOpeners();

  // ── Server-side filters (driven by query-config, synced to URL) ─────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "trucks",
    trucksTrucksQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => {
    const userFilters = rulesToFiltersParam(rules, queryConfig);
    // The tab clause is only sent once query-config confirms the field — a
    // fragment the backend drops would silently show every truck under one tab.
    const supported = Object.entries(tabFilter ?? {}).filter(([field, clause]) =>
      Object.keys(clause).every((op) => supportsFilter(queryConfig, field, op)),
    );
    const tabClause =
      supported.length > 0 ? JSON.stringify(Object.fromEntries(supported)) : undefined;
    return mergeFiltersJson(tabClause, userFilters);
  }, [rules, queryConfig, tabFilter]);
  const waitingForConfig = tabFilter !== null && isConfigLoading;
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(TRUCK_SORT_FIELDS);
  // Тумблер фильтров в тулбаре; раскрыт по умолчанию, если фильтры пришли из URL.
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // ── Text search — debounced before it hits the server ──
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  // ── Mutations ─────────────────────────────────────────────────────────────
  const { mutateAsync: updateTruck } = useUpdateTruckMutation();

  const handleUpdateStatus = useCallback(
    async (id: string, apiStatus: string) => {
      try {
        await updateTruck({ uuid: id, data: { status: apiStatus as TruckStatus } });
      } catch (error) {
        showErrorToast(getApiErrorMessage(error, "Failed to update truck status"));
      }
    },
    [updateTruck],
  );

  // ── Data queries ──────────────────────────────────────────────────────────
  const {
    rows,
    total,
    data: listData,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteTrucksQuery(
    {
      search: search || undefined,
      filters,
      sort: sortParam,
    },
    // A tab's clause waits for query-config — sent on a guess it would be
    // dropped, and the first request would list every truck under the tab.
    { enabled: !waitingForConfig },
  );

  /* Export sends the same request the list just made (minus paging) so the
     file holds exactly the trucks on screen — the status tab is a filter clause
     on this one endpoint, so it travels too. Once the user narrows the board
     (panel filters or search) the Export button and dialog say how many rows
     the file will hold — the server total, `null` while it loads. A tab alone
     is not "narrowed": every tab but All would otherwise wear a badge. */
  const exportQuery = useMemo<ExportQuery>(
    () => ({ filters: filters ?? null, search: search || null, sort: sortParam ?? null }),
    [filters, search, sortParam],
  );
  const isNarrowedByUser = rules.length > 0 || Boolean(search);
  const exportRowCount = isNarrowedByUser ? (listData ? total : null) : undefined;

  // ── Columns ───────────────────────────────────────────────────────────────
  const columns = useMemo(
    () =>
      withServerSortability(
        getTruckColumns({
          truckHref: truckPageHref,
          onUpdateStatus: handleUpdateStatus,
          showCompany,
          renderPoolAction,
        }),
        TRUCK_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [truckPageHref, handleUpdateStatus, showCompany, renderPoolAction, queryConfig?.sortable],
  );

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load trucks"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="trucks-table-main"
          autoHeight
          renderToolbar={renderToolbar}
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          // Figma 1678:120918 puts the whole cluster on the right: search, then
          // the icon buttons, then the CTA past the table-settings gear.
          columns={columns}
          data={rows}
          serverSorting={{ sorting, onSortingChange }}
          enableUserColumnPinLeft
          isLoading={isLoading || waitingForConfig}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          enableSelection
          // Rows are keyed by uuid (`TruckRow.id`), so a selection survives a
          // filter change and the ids the grid hands back are the uuids.
          onExport={
            onExport
              ? (selected, exportFilters, selectedRowIds) =>
                  onExport(selectedRowIds ?? selected.map((row) => row.id), exportFilters)
              : undefined
          }
          onExportAll={onExportAll}
          isExportDisabled={isExportDisabled}
          exportQuery={exportQuery}
          exportRowCount={exportRowCount}
          exportSelectionViaToolbar
          /* Far left: the Filters button, the page's Show dropdown, then
             `query-config.quick_filters` (renders nothing when it declares none). */
          renderToolbarLeft={() => (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <QueryFilterButton
                config={queryConfig}
                isLoading={isConfigLoading}
                activeCount={activeFieldCount(rules)}
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                className={toolbarIconButtonClass}
              />
              {renderToolbarStart}
              <QueryQuickFilters
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                exclude={TRUCKS_QUICK_FILTER_EXCLUDE}
                include={TRUCKS_QUICK_FILTER_INCLUDE}
                options={TRUCK_FILTER_OPTIONS}
              />
            </div>
          )}
          renderToolbarRight={() => (
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              aria-label="Search trucks"
              className="w-[240px]"
            />
          )}
          renderToolbarEnd={renderToolbarEnd}
          renderBeforeBody={
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              options={TRUCK_FILTER_OPTIONS}
              open={filtersOpen}
            />
          }
          renderToolbarAfterSettings={
            canCreateTruck ? (
              <Button asChild className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none">
                <ScopedLink href={newTruckHref}>
                  <Plus className="mr-1.5 size-4" />
                  Add truck
                </ScopedLink>
              </Button>
            ) : undefined
          }
        />

        {/* The grid is `autoHeight`, so the page — not the table — scrolls;
            stuck to the viewport's bottom the counts stay next to the rows
            they describe (the trailers board's strip). */}
        <TrucksSummaryBar
          filters={filters}
          search={search || undefined}
          enabled={!waitingForConfig}
          className="sticky bottom-0 z-10 border-t border-line bg-surface px-1 py-2"
        />
      </div>
    </div>
  );
}

export default React.memo(TrucksTable);
