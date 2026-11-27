"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Plus } from "lucide-react";
import { useDebouncedValue, useEntityDetailUrlOpeners } from "@/shared/hooks";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { brokersBrokersQueryConfig } from "@/shared/api/generated/brokers/brokers";
import {
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { ExportCountBadge } from "@/shared/ui/table-toolbar";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import type { ExportQuery } from "@/shared/api/generated/models";
import { useInfiniteBrokersQuery } from "@/entities/broker";
import { getBrokerColumns } from "./columns";
import { ButtonsGroup, ButtonsGroupItem, SearchField } from "@/shared/ui";
import { IconDownload01 } from "@/shared/ui/icons";

/** column.id → backend sort field; пересекается с `query-config.sortable`. */
const BROKER_SORT_FIELDS: SortFieldMap = {
  name: "name",
  email: "email",
  phone: "phone",
  websiteUrl: "website_url",
  mcNumber: "mc_number",
  creditScore: "credit_score",
  status: "status",
};

export interface BrokersTableProps {
  onNewBroker: () => void;
  /** Задаётся в `app/` — обёртка тулбара (например command bar с табами секции). */
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
  /**
   * Export the checked brokers — their uuids only, never the board query, so
   * the file is exactly what the user ticked even after the filters changed
   * under the selection. Surfaced on the group's Export cell.
   */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /**
   * Export the board: `query` is its current list request (panel filters,
   * search, sort) so the file matches the rows on screen, `rowCount` their total.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
  /** Leading cell(s) of the actions group (e.g. `<ImportButton grouped />`) —
   *  render before Export and Filter inside the one segmented group. */
  renderToolbarEnd?: React.ReactNode;
}

export function BrokersTable({
  onNewBroker,
  renderToolbar,
  onExport,
  onExportAll,
  isExportDisabled,
  renderToolbarEnd,
}: BrokersTableProps) {
  const canCreateBroker = useCan(PERMISSIONS.BROKER_CREATE);

  // ── URL-driven broker detail (a full page now, not a `?broker=` panel) ────
  const { brokerPageHref } = useEntityDetailUrlOpeners();

  // ── Server-side filters (driven by query-config, synced to URL) ─────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "brokers",
    brokersBrokersQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(BROKER_SORT_FIELDS);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // ── Text search (Figma 3853:77036) — debounced before it hits the server ──
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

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
  } = useInfiniteBrokersQuery({
    search: search || undefined,
    filters,
    sort: sortParam,
  });

  /* Export sends the same request the list just made (minus paging) so the
     file holds exactly the brokers on screen. Once the user narrows the board
     (panel filters or search) the Export cell and dialog say how many rows the
     file will hold — the server total, `null` while it loads. */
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
        getBrokerColumns({ brokerHref: brokerPageHref }),
        BROKER_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    [brokerPageHref, queryConfig?.sortable],
  );

  // ── Error message ─────────────────────────────────────────────────────────
  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <QueryFilterError
        isError={isError}
        error={error}
        fallback="Failed to load brokers"
        onRetry={() => void refetch()}
        isRetrying={isFetching}
      />

      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="brokers-table-main"
          autoHeight
          toolbarVariant="bar"
          compactLayout
          flushToolbar
          // Everything on the right (Figma 3853:77034): the search box, one
          // segmented group [import | export | filter], the table-settings
          // gear, then the CTA. The left cluster is empty: the quick filters
          // that used to sit there were dropped from the design. Export is a
          // cell of the group, so the grid draws no button of its own
          // (`exportButton="custom"`) and hands the cell its control instead.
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
          // Rows are keyed by uuid (`BrokerRow.id`), so a selection survives a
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
          exportButton="custom"
          renderToolbarRight={(_table, { exportControl }) => (
            <>
              <SearchField
                value={searchInput}
                onChange={setSearchInput}
                aria-label="Search brokers"
                className="w-[240px]"
              />
              <ButtonsGroup className="shrink-0">
                {renderToolbarEnd}
                {exportControl ? (
                  <ButtonsGroupItem
                    aria-label="Export table"
                    title={exportControl.title ?? "Export table"}
                    disabled={exportControl.disabled}
                    onClick={exportControl.onClick}
                    className="relative"
                  >
                    <IconDownload01 aria-hidden />
                    {/* Inset: the group's `overflow-hidden` clips a corner badge. */}
                    <ExportCountBadge count={exportControl.badgeCount} placement="inset" />
                  </ButtonsGroupItem>
                ) : null}
                {/* Sorting has no separate button — the column headers carry
                    it, same as every table on this shell. */}
                <QueryFilterButton
                  grouped
                  config={queryConfig}
                  isLoading={isConfigLoading}
                  activeCount={activeFieldCount(rules)}
                  open={filtersOpen}
                  onOpenChange={setFiltersOpen}
                />
              </ButtonsGroup>
            </>
          )}
          renderBeforeBody={
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          }
          renderToolbarAfterSettings={
            canCreateBroker ? (
              <Button
                className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
                onClick={onNewBroker}
              >
                <Plus className="mr-1.5 size-4" />
                Add broker
              </Button>
            ) : null
          }
        />
      </div>
    </div>
  );
}

export default React.memo(BrokersTable);
