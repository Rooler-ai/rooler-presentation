"use client";

import { useMemo, useState, type ReactNode } from "react";

import type { ExportQuery, QueryConfig } from "@/shared/api/generated/models";
import { toolbarIconButtonClass, useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable, type ColumnDef } from "@/shared/ui/data-grid-table";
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

import {
  useInfiniteReportQuery,
  type ReportPage,
  type ReportPageParams,
  type ReportQueryKeys,
} from "../hooks/use-infinite-report-query";
import { reportExportQuery, reportExportRowCount, selectedReportUuids } from "../lib/report-export";

/** What the route (`app/`) hands a report table — the same for every report. */
export interface ReportTableToolbarProps {
  /** Extra toolbar-end content — set in `app/`. */
  renderToolbarEnd?: ReactNode;
  /**
   * Export the checked rows — their uuids only, never the report query, so
   * the file is exactly what the user ticked even after the filters changed
   * under the selection. Surfaced on the toolbar Export button.
   */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  /**
   * Export the report: `query` is its current list request (panel filters) so
   * the file matches the rows on screen, `rowCount` their total.
   */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  isExportDisabled?: boolean;
}

export interface ReportTableProps<TRow extends { uuid: string }> extends ReportTableToolbarProps {
  /**
   * The report's own id: the grid's `tableId` (column state) and the
   * `useQueryConfig` entity (filter metadata cache). Never an operational
   * table's id, even when the rows have the same shape — the report's
   * `query-config` is a different URL and may drift.
   */
  tableId: string;
  /** URL search param that holds the panel filters, e.g. `trips_report_filters`. */
  filtersParam: string;
  /** The generated `…QueryConfig` endpoint of the report. */
  fetchQueryConfig: () => Promise<QueryConfig>;
  /** The slice's key factory — `createQueryKeys("reports-…")`. */
  queryKeys: ReportQueryKeys;
  /** The generated list endpoint of the report. */
  fetchPage: (params: ReportPageParams) => Promise<ReportPage<TRow>>;
  /**
   * The columns. Must be a stable reference (a module-level function, or
   * `useCallback`) — the columns are rebuilt when it changes.
   */
  getColumns: (options: { showCompany: boolean }) => ColumnDef<TRow>[];
  /** Shown when the list fails and the backend sent no message. */
  errorFallback: string;
}

/**
 * A read-only, filterable, exportable report over a paged `GET /reports/…`
 * list: query-config filters (quick filters, panel, URL state), infinite
 * scroll, row selection keyed by uuid and the two exports (the checked rows /
 * the rows on screen). A report slice is a thin configuration of this — its
 * endpoint, keys, columns and names.
 */
export function ReportTable<TRow extends { uuid: string }>({
  tableId,
  filtersParam,
  fetchQueryConfig,
  queryKeys,
  fetchPage,
  getColumns,
  errorFallback,
  renderToolbarEnd,
  onExport,
  onExportAll,
  isExportDisabled,
}: ReportTableProps<TRow>) {
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    tableId,
    fetchQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(filtersParam);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    total,
    data: listData,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteReportQuery<TRow>({ queryKeys, fetchPage, filters });

  /* Export sends the same request the list just made (minus paging) so the
     file holds exactly the rows on screen. Once the user narrows the report
     (panel filters) the Export button and dialog say how many rows the file
     will hold — the server total, `null` while it loads. */
  const exportQuery = useMemo(() => reportExportQuery(filters), [filters]);
  const exportRowCount = reportExportRowCount({
    isNarrowed: rules.length > 0,
    isLoaded: Boolean(listData),
    total,
  });

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(() => getColumns({ showCompany }), [getColumns, showCompany]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId={tableId}
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        enableSelection
        // Rows are keyed by uuid (`getRowId`), so a selection survives a filter
        // change and the ids the grid hands back are the uuids.
        onExport={
          onExport
            ? (selected, exportFilters, selectedRowIds) =>
                onExport(selectedReportUuids(selected, selectedRowIds), exportFilters)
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
          <>
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
            {renderToolbarEnd}
          </>
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback={errorFallback}
              onRetry={() => void refetchList()}
              isRetrying={isListFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          </>
        }
      />
    </div>
  );
}
