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
  mergeFiltersJson,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  useQueryConfig,
  useUrlFilterRules,
  rulesToFiltersParam,
  type FilterFieldOption,
} from "@/shared/ui/query-filters";
import { trailersTrailersQueryConfig } from "@/shared/api/generated/trailers/trailers";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { TRAILER_STATUS_CONFIG } from "../model/status-config";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import { useInfiniteTrailersQuery } from "../hooks/use-trailers-query";
import { useTrailersSummaryQuery } from "../hooks/use-trailers-summary-query";
import { useUpdateTrailerMutation } from "../hooks/use-trailer-mutations";
import { getTrailerColumns } from "./columns";
import { TrailersSummaryBar } from "./trailers-summary-bar";
import type { ExportQuery, TrailerStatus } from "@/shared/api/generated/models";
import {
  COMPANY_COLUMN_ID,
  COMPANY_SORT_FIELD,
  ScopedLink,
  SearchField,
  toolbarIconButtonClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import { useScopeKey } from "@/shared/tenancy";
import { useTrailersRealtime } from "../realtime/use-trailers-realtime";
import type { TrailerRow } from "../model/trailer";

/** column.id → backend sort field; пересекается с `query-config.sortable`. */
const TRAILER_SORT_FIELDS: SortFieldMap = {
  trailerNumber: "trailer_number",
  make: "make",
  model: "model",
  year: "year",
  vin: "vin",
  plateNumber: "plate_number",
  state: "state",
  status: "status",
  currentDriverName: "current_driver_name",
  assignedTruck: "assigned_truck_number",
  motionState: "telematics.motion_state",
  gatewayStatus: "telematics.gateway_status",
  registrationExpiresOn: "registration_expires_on",
  notesCount: "notes_count",
  ownership: "ownership.ownership_type",
  lastUpdatedAt: "updated_at",
  [COMPANY_COLUMN_ID]: COMPANY_SORT_FIELD,
};

/**
 * Backend quick filters kept off the toolbar — Trailer type and Fleet manager
 * are not wanted up front; both stay in the Filters panel.
 */
const TRAILERS_QUICK_FILTER_EXCLUDE = ["trailer_type.uuid", "fleet_manager.uuid"];

/** The Driver picker (assigned drivers, `$in`) — first after the Filters button. */
const TRAILERS_QUICK_FILTER_INCLUDE = [{ field: "assigned_drivers.uuid" }];

/** Статусы в фильтре — те же подписи и цветные точки, что в колонке Status. */
const TRAILER_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  status: TRAILER_STATUS_CONFIG.map((s) => ({
    value: s.apiValue,
    label: s.label,
    dotColor: s.color,
  })),
};

/** 36px square icon buttons of the design-refresh toolbar. */

export interface TrailersTableProps {
  /** Where the "Add Trailer" CTA goes — the create wizard's route. */
  newTrailerHref: string;
  /**
   * The `filters` JSON the active board tab contributes, from
   * `useTrailerBoardTabs`. Merged UNDER the filter panel's own rules, so a user
   * who filters `status` by hand while the Inactive tab is on means their own
   * choice, not the tab's.
   */
  tabFilter?: string;
  /** Hold the list request while the tab's clause awaits query-config (`useTrailerBoardTabs`). */
  waitForConfig?: boolean;
  /**
   * Export the checked trailers — their uuids only, never the board query, so
   * the file is exactly what the user ticked even after the filters changed
   * under the selection. Surfaced on the toolbar Export button.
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
  /** The inline action of a pool row (the page's Assign), beside its Unassigned pill. */
  renderPoolAction?: (row: TrailerRow) => React.ReactNode;
}

export function TrailersTable({
  newTrailerHref,
  tabFilter,
  waitForConfig = false,
  onExport,
  onExportAll,
  isExportDisabled,
  renderToolbarEnd,
  renderPoolAction,
}: TrailersTableProps) {
  const canCreateTrailer = useCan(PERMISSIONS.TRAILER_CREATE);
  const showCompany = useShowCompanyColumn();

  // Assign / unassign / transfer and pool moves refetch the list and the tab
  // counts (Pattern A).
  useTrailersRealtime(useScopeKey());

  // Trailers are the subject of this table, not a passing reference, so the
  // number links to the full detail page rather than opening the `?trailer=`
  // drawer other tables still use. `?from=` brings the back arrow back to this
  // list as filtered.
  const { trailerPageHref, truckPageHref } = useEntityDetailUrlOpeners();

  // ── Server-side filters (driven by query-config, synced to URL) ─────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "trailers",
    trailersTrailersQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(TRAILER_SORT_FIELDS);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const filters = useMemo(
    () => mergeFiltersJson(tabFilter, panelFilters),
    [tabFilter, panelFilters],
  );
  // Status is a quick filter on the All tab only — every other tab already
  // narrows the board itself, and it stays available in the panel.
  const quickFilterExclude = useMemo(
    () =>
      tabFilter ? [...TRAILERS_QUICK_FILTER_EXCLUDE, "status"] : TRAILERS_QUICK_FILTER_EXCLUDE,
    [tabFilter],
  );

  // ── Text search — debounced before it hits the server ──
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim()) || undefined;

  // The footer describes what the grid is actually showing, so it counts the
  // set WITH the tab and the search applied — unlike the tab badges, which
  // count the set the tabs divide (`useTrailerBoardTabs`, panel filters only).
  // On "All" with no search the two requests key the same and React Query
  // serves both from one.
  const { data: footerSummary, isLoading: isFooterSummaryLoading } = useTrailersSummaryQuery({
    filters,
    search,
  });

  // ── Mutations ─────────────────────────────────────────────────────────────
  const { mutateAsync: updateTrailer } = useUpdateTrailerMutation();

  const handleUpdateStatus = useCallback(
    async (id: string, apiStatus: string) => {
      try {
        await updateTrailer({ uuid: id, data: { status: apiStatus as TrailerStatus } });
      } catch (error) {
        showErrorToast(getApiErrorMessage(error, "Failed to update trailer status"));
      }
    },
    [updateTrailer],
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
  } = useInfiniteTrailersQuery({ search, filters, sort: sortParam }, { enabled: !waitForConfig });

  /* Export sends the same request the list just made (minus paging) so the
     file holds exactly the trailers on screen — the board tab is a filter
     clause on this one endpoint, so it travels too. Once the user narrows the
     board (panel filters or search) the Export button and dialog say how many
     rows the file will hold — the server total, `null` while it loads. A tab
     alone is not "narrowed": every tab but All would otherwise wear a badge. */
  const exportQuery = useMemo<ExportQuery>(
    () => ({ filters: filters ?? null, search: search ?? null, sort: sortParam ?? null }),
    [filters, search, sortParam],
  );
  const isNarrowedByUser = rules.length > 0 || Boolean(search);
  const exportRowCount = isNarrowedByUser ? (listData ? total : null) : undefined;

  // ── Columns ───────────────────────────────────────────────────────────────
  const columns = useMemo(
    () =>
      withServerSortability(
        getTrailerColumns({
          trailerHref: trailerPageHref,
          truckHref: truckPageHref,
          onUpdateStatus: handleUpdateStatus,
          showCompany,
          renderPoolAction,
        }),
        TRAILER_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [
      trailerPageHref,
      truckPageHref,
      handleUpdateStatus,
      showCompany,
      renderPoolAction,
      queryConfig?.sortable,
    ],
  );

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load trailers"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <DataGridTable
          tableId="trailers-table-main"
          autoHeight
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          // Figma 2033:163207 — same shell as Fleet > Trucks: the whole cluster
          // sits on the right (search, then the icon buttons, then the CTA past
          // the table-settings gear), over a compact grid with column rules.
          columns={columns}
          data={rows}
          serverSorting={{ sorting, onSortingChange }}
          enableUserColumnPinLeft
          isLoading={isLoading || waitForConfig}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          enableSelection
          // Rows are keyed by uuid (`TrailerRow.id`), so a selection survives a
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
          /* Far left: the Filters button, then `query-config.quick_filters`
             (renders nothing when it declares none). */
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
              <QueryQuickFilters
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                exclude={quickFilterExclude}
                include={TRAILERS_QUICK_FILTER_INCLUDE}
                options={TRAILER_FILTER_OPTIONS}
              />
            </div>
          )}
          renderToolbarRight={() => (
            <SearchField
              value={searchInput}
              onChange={setSearchInput}
              aria-label="Search trailers"
              className="w-[240px]"
            />
          )}
          renderToolbarEnd={renderToolbarEnd}
          renderBeforeBody={
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              options={TRAILER_FILTER_OPTIONS}
              open={filtersOpen}
            />
          }
          renderToolbarAfterSettings={
            canCreateTrailer ? (
              <Button asChild className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none">
                <ScopedLink href={newTrailerHref}>
                  <Plus className="mr-1.5 size-4" />
                  Add Trailer
                </ScopedLink>
              </Button>
            ) : undefined
          }
        />

        {/* The grid is `autoHeight`, so the page — not the table — scrolls, and
            an inline strip would end up below every row infinite scroll has
            loaded. Stuck to the viewport's bottom the counts stay next to the
            rows they describe; where sticky does not apply it simply renders
            in place. */}
        <TrailersSummaryBar
          summary={footerSummary}
          isLoading={isFooterSummaryLoading}
          className="sticky bottom-0 z-10 border-t border-line bg-surface px-1 py-2"
        />
      </div>
    </div>
  );
}

export default React.memo(TrailersTable);
