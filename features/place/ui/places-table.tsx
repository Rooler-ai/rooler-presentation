"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/shared/ui/components/button";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import { EllipsisIcon, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { placesPlacesQueryConfig } from "@/shared/api/generated/places/places";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { CreatePlaceDrawer } from "@/features/place/ui/create-place-dialog";
import { useInfinitePlacesQuery } from "@/entities/place";
import type { ExportQuery } from "@/shared/api/generated/models";
import { getPlaceColumns } from "./columns";
import { PlaceEditDialog } from "./place-edit-dialog";
import type { PlaceRow } from "@/entities/place";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { toolbarIconButtonClass } from "@/shared/ui";

/** 36px square icon buttons of the design-refresh toolbar (see Drivers/Trucks). */

/** column.id → backend sort field; пересекается с `query-config.sortable`. */
const PLACE_SORT_FIELDS: SortFieldMap = {
  name: "name",
  city: "city",
  state: "state",
  postalCode: "postal_code",
  phone: "phone",
  email: "email",
};

export type PlacesTableProps = {
  /** Задаётся в `app/` — обёртка тулбара (например command bar с табами секции). */
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
  /**
   * Export the checked places — their uuids only, never the board query, so
   * the file is exactly what the user ticked even after the filters changed
   * under the selection. Surfaced on the toolbar Export button.
   */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /**
   * Export the board: `query` is its current list request (panel filters,
   * sort) so the file matches the rows on screen, `rowCount` their total.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
};

export function PlacesTable({
  renderToolbar,
  onExport,
  onExportAll,
  isExportDisabled,
}: PlacesTableProps) {
  const canCreatePlace = useCan(PERMISSIONS.PLACE_CREATE);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editPlace, setEditPlace] = useState<PlaceRow | null>(null);

  // ── Server-side filters (driven by query-config, synced to URL) ─────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "places",
    placesPlacesQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(PLACE_SORT_FIELDS);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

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
  } = useInfinitePlacesQuery({
    /* No text search on this table — the toolbar carries filters only. The
       hook still takes `search`, so putting the box back is one prop. */
    filters,
    sort: sortParam,
  });

  /* Export sends the same request the list just made (minus paging) so the
     file holds exactly the places on screen. Once the user narrows the board
     (panel filters) the Export button and dialog say how many rows the file
     will hold — the server total, `null` while it loads. */
  const exportQuery = useMemo<ExportQuery>(
    () => ({ filters: filters ?? null, search: null, sort: sortParam ?? null }),
    [filters, sortParam],
  );
  const exportRowCount = rules.length > 0 ? (listData ? total : null) : undefined;

  // ── Columns (base + actions) ──────────────────────────────────────────────
  const columns = useMemo((): ColumnDef<PlaceRow>[] => {
    const base = getPlaceColumns();
    const actionsCol: ColumnDef<PlaceRow> = {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <Can permission={PERMISSIONS.PLACE_UPDATE}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <div className="flex justify-end">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 shadow-none"
                  aria-label="More options"
                >
                  <EllipsisIcon size={16} aria-hidden />
                </Button>
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditPlace(row.original)}>Edit</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Can>
      ),
      size: 60,
      minSize: 60,
      enableHiding: false,
      enableSorting: false,
    };
    return [...withServerSortability(base, PLACE_SORT_FIELDS, queryConfig?.sortable), actionsCol];
  }, [queryConfig?.sortable]);

  // ── Error message ─────────────────────────────────────────────────────────
  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load places"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="places-table-main"
          autoHeight
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          // Everything on the right: the icon buttons, then the CTA past the
          // table-settings gear — the shell HR > Drivers (Figma 1153:76138)
          // and Fleet > Trucks use.
          columns={columns}
          data={rows}
          serverSorting={{ sorting, onSortingChange }}
          enableUserColumnPinLeft
          isLoading={isLoading}
          fetchNextPage={() => void fetchNextPage()}
          hasNextPage={Boolean(hasNextPage)}
          isFetchingNextPage={isFetchingNextPage}
          renderToolbar={renderToolbar}
          enableSelection
          // Rows are keyed by uuid (`PlaceRow.id`), so a selection survives a
          // filter change and the ids the grid hands back are the uuids.
          onExport={
            onExport
              ? (selected, exportFilters, selectedRowIds) =>
                  onExport(selectedRowIds ?? selected.map((s) => s.id), exportFilters)
              : undefined
          }
          onExportAll={onExportAll}
          isExportDisabled={isExportDisabled}
          exportQuery={exportQuery}
          exportRowCount={exportRowCount}
          exportSelectionViaToolbar
          /* `query-config.quick_filters` — the dimensions the backend ranks first
             for this entity. Renders nothing when it declares none. */
          renderToolbarLeft={() => (
            <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
          )}
          renderToolbarEnd={
            /* Filtering keeps its own button; sorting lost its separate one —
               the column headers carry it, same as every table on this shell. */
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
          }
          renderBeforeBody={
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          }
          renderToolbarAfterSettings={
            canCreatePlace ? (
              <Button
                className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
                onClick={() => setIsCreateOpen(true)}
              >
                <Plus className="mr-1.5 size-4" />
                Add place
              </Button>
            ) : null
          }
        />
      </div>

      <CreatePlaceDrawer
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        title="Create New Place"
        description="Add a new place to your system. Fill in the required information below."
        onCreated={() => setIsCreateOpen(false)}
      />

      {/* Edit dialog */}
      <PlaceEditDialog
        place={editPlace}
        isOpen={editPlace !== null}
        onClose={() => setEditPlace(null)}
      />
    </div>
  );
}

export default React.memo(PlacesTable);
