"use client";

import React, { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/shared/ui/components/button";
import { SearchField, useShowCompanyColumn } from "@/shared/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Check, ChevronDown } from "lucide-react";
import type { ExportQuery } from "@/shared/api/generated/models";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { IconFuel } from "@/shared/ui/icons";
import { useDebouncedValue } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useInfiniteFuelStopsQuery } from "../hooks/use-fuel-stops-query";
import { mapRouteStopToRow } from "../model/fuel";
import { getFuelColumns } from "./columns";
import { FuelStopDetailDialog } from "./fuel-stop-detail-dialog.lazy";
import { FuelStopFormDialog } from "./fuel-stop-form-dialog";
import { CHAIN_OPTIONS } from "../lib/constants";
import type { FuelRouteResponse } from "../model/fuel";

export interface FuelStopsTableProps {
  routeResponse: FuelRouteResponse | null;
  /** fuel_stop_id values selected by the route planner — reserved for future row highlighting */
  selectedStopIds: string[];
  /**
   * Export the checked stops — their uuids only, never the board query, so the
   * file is exactly what the user ticked even after the filters changed under
   * the selection. Surfaced on the toolbar Export button.
   */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /**
   * Export the catalog: a non-querykit board, so its list params (`search`,
   * `chain`) go as `query.params`; `rowCount` is their total.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
  /** Extra toolbar controls rendered right before the Export button (e.g. the Import button, composed by the page). */
  toolbarEnd?: ReactNode;
  /** Rightmost toolbar slot, after Export/settings — the primary CTA (loads canon). */
  toolbarAfterSettings?: ReactNode;
  /**
   * The action under the "No fuel stops yet" empty state (the Import button,
   * composed by the page for roles with `fuel_stop:create`). Shown only when
   * the company's catalog itself is empty, not when a search finds nothing.
   */
  emptyAction?: ReactNode;
}

/**
 * The catalog is per company and starts empty — until the company imports its
 * stations the fuel planner has nothing to plan through. A narrowed list that
 * comes back empty is a different message.
 */
function FuelStopsEmptyState({ filtered, action }: { filtered: boolean; action?: ReactNode }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <IconFuel />
        </EmptyMedia>
        <EmptyTitle>{filtered ? "No fuel stops match" : "No fuel stops yet"}</EmptyTitle>
        <EmptyDescription>
          {filtered
            ? "Try a different search or chain."
            : "Your company's fuel stops list starts empty. Import your stations and their prices — the fuel planner only plans stops from this list."}
        </EmptyDescription>
      </EmptyHeader>
      {!filtered && action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  );
}

export function FuelStopsTable({
  routeResponse,
  onExport,
  onExportAll,
  isExportDisabled,
  toolbarEnd,
  toolbarAfterSettings,
  emptyAction,
}: FuelStopsTableProps) {
  const isRouteMode = routeResponse !== null;

  // ── Filter state ─────────────────────────────────────────────────────────
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());
  const [chainFilter, setChainFilter] = useState<string | null>(null);

  // ── TanStack Query (infinite scroll) ─────────────────────────────────────
  const {
    rows: fetchedRows,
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
  } = useInfiniteFuelStopsQuery(
    isRouteMode
      ? {}
      : {
          search: search || undefined,
          chain: chainFilter ?? undefined,
        },
  );

  /* Export sends the catalog's own list params (minus paging) so the file holds
     the stops on screen. Fuel stops is not a querykit board: everything goes in
     `params`, never `filters/sort/search`. Route mode shows planner projections,
     not the catalog, so it sends no query. Once the user narrows the catalog
     (search or chain) the Export button and dialog carry its server total. */
  const exportQuery = useMemo<ExportQuery | undefined>(() => {
    if (isRouteMode) return undefined;
    const params: Record<string, unknown> = {};
    if (search) params.search = search;
    if (chainFilter) params.chain = chainFilter;
    return { params };
  }, [isRouteMode, search, chainFilter]);
  const isNarrowedByUser = !isRouteMode && (Boolean(search) || chainFilter !== null);
  const exportRowCount = isNarrowedByUser ? (listData ? total : null) : undefined;

  // In route mode show all stops from route response sorted by route fraction.
  // In normal mode show the infinitely-loaded fetched rows.
  const rows = useMemo(() => {
    if (isRouteMode) {
      return routeResponse!.all_stops
        .slice()
        .sort((a, b) => a.route_fraction - b.route_fraction)
        .map(mapRouteStopToRow);
    }
    return fetchedRows;
  }, [isRouteMode, routeResponse, fetchedRows]);

  // Edit is a catalog write — same narrow roles as the import (BAC-333). Route
  // mode rows are planner projections keyed by fuel_stop_id, not editable.
  const canEditStops = useCan(PERMISSIONS.FUEL_STOP_UPDATE);
  // Stops are per company (doc 12 §2.22): under several selected companies each row names its own.
  const showCompany = useShowCompanyColumn();
  const [editStopUuid, setEditStopUuid] = useState<string | null>(null);
  // Row click opens the read-only detail (info grid + map + Statistics Fuel).
  // Route-mode rows are planner projections keyed by fuel_stop_id — no detail.
  const [detailStopUuid, setDetailStopUuid] = useState<string | null>(null);
  const columns = useMemo(
    () =>
      getFuelColumns({
        onEditStop: canEditStops && !isRouteMode ? (row) => setEditStopUuid(row.uuid) : undefined,
        showCompany: showCompany && !isRouteMode,
      }),
    [canEditStops, isRouteMode, showCompany],
  );

  const errorMessage = error instanceof Error ? error.message : "Failed to load fuel stops";

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      {/* Route mode banner — shrink-0 so it doesn't steal height from DataGridTable */}
      {isRouteMode && (
        <div className="flex shrink-0 items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
          <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
          Showing <span className="font-semibold">{routeResponse!.all_stops.length}</span> fuel
          stops along planned route —{" "}
          <span className="font-semibold">{routeResponse!.stops_count} selected</span>. Clear the
          route to restore the full stops list.
        </div>
      )}

      {/* Error banner — shrink-0 */}
      {isError && (
        <div
          role="alert"
          className="flex shrink-0 flex-col gap-3 rounded-md border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-destructive">{errorMessage}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            {isFetching ? "Retrying…" : "Retry"}
          </Button>
        </div>
      )}

      {/* Data grid fills remaining height — same pattern as other feature tables */}
      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="fuel-stops-table"
          // 36px toolbar controls (export/settings) — the loads sizing.
          toolbarVariant="bar"
          columns={columns}
          data={rows}
          enableUserColumnPinLeft
          isLoading={isRouteMode ? false : isLoading}
          fetchNextPage={isRouteMode ? undefined : () => void fetchNextPage()}
          hasNextPage={isRouteMode ? false : Boolean(hasNextPage)}
          isFetchingNextPage={isRouteMode ? false : isFetchingNextPage}
          enableSelection
          emptyState={
            isRouteMode ? undefined : (
              <FuelStopsEmptyState filtered={isNarrowedByUser} action={emptyAction} />
            )
          }
          onRowClick={isRouteMode ? undefined : (row) => setDetailStopUuid(row.uuid)}
          // Keyed by uuid so a selection survives a filter change and the ids
          // the grid hands back for a selection export are the uuids.
          getRowId={(row) => row.uuid}
          onExport={
            onExport
              ? (selected, exportFilters, selectedRowIds) =>
                  onExport(selectedRowIds ?? selected.map((row) => row.uuid), exportFilters)
              : undefined
          }
          onExportAll={onExportAll}
          isExportDisabled={isExportDisabled}
          exportQuery={exportQuery}
          exportRowCount={exportRowCount}
          exportSelectionViaToolbar
          renderToolbarEnd={toolbarEnd}
          renderToolbarAfterSettings={toolbarAfterSettings}
          renderToolbarRight={
            isRouteMode
              ? undefined
              : () => (
                  <div className="flex items-center gap-2">
                    {/* Search — station name, city or address (Figma 3536:61318) */}
                    <SearchField
                      value={searchInput}
                      onChange={setSearchInput}
                      aria-label="Search fuel stops"
                      className="w-[240px]"
                    />
                    {/* Chain filter (Figma 3536:61319) */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 w-[220px] justify-between gap-1 rounded-[10px] border-line text-sm font-normal shadow-none"
                        >
                          {chainFilter
                            ? (CHAIN_OPTIONS.find((c) => c.value === chainFilter)?.label ??
                              chainFilter)
                            : "All Chains"}
                          <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-[220px]">
                        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                          Filter by Chain
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setChainFilter(null)}>
                          <span>All Chains</span>
                          {chainFilter === null && <Check className="ml-auto h-3 w-3" />}
                        </DropdownMenuItem>
                        {CHAIN_OPTIONS.map((opt) => (
                          <DropdownMenuItem
                            key={opt.value}
                            onClick={() => setChainFilter(opt.value)}
                          >
                            <span>{opt.label}</span>
                            {chainFilter === opt.value && <Check className="ml-auto h-3 w-3" />}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                )
          }
        />
      </div>

      <FuelStopDetailDialog
        open={detailStopUuid !== null}
        onOpenChange={(open) => (!open ? setDetailStopUuid(null) : undefined)}
        stopUuid={detailStopUuid}
        onEditStop={
          canEditStops
            ? (uuid) => {
                setDetailStopUuid(null);
                setEditStopUuid(uuid);
              }
            : undefined
        }
      />

      <FuelStopFormDialog
        open={editStopUuid !== null}
        onOpenChange={(open) => (!open ? setEditStopUuid(null) : undefined)}
        stopUuid={editStopUuid}
      />
    </div>
  );
}

export default React.memo(FuelStopsTable);
