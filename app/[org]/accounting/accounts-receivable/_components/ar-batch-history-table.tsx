"use client";

import { useMemo, useState } from "react";

import {
  AR_BATCH_EXPORT_COLUMNS,
  getArBatchHistoryColumns,
  useInfiniteArBatchesQuery,
} from "@/features/accounting/ar";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import {
  useAccountingSyncListOffer,
  withAccountingSyncSummaryColumn,
} from "@/entities/accounting-sync";
import { useDebouncedValue } from "@/shared/hooks";
import { SearchField, useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import type { ExportQuery } from "@/shared/api/generated/models";
import {
  QueryFilterButton,
  QueryFilterPanel,
  activeFieldCount,
  mergeFiltersJson,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { accountingArBatchesBatchesQueryConfig } from "@/shared/api/generated/accounting-—-ar-batches/accounting-—-ar-batches";

import { ArQueryErrorAlert } from "./ar-query-error-alert";

/**
 * The mirror of For Review's `{ status: { $ne: "paid" } }` (`AR_FOR_REVIEW_BATCH_FILTERS`):
 * together the two tabs partition the batches, so a batch is on exactly one of them.
 * Keep the pair in sync — a status matched by neither would vanish from the UI.
 */
const AR_BATCH_HISTORY_FILTERS = JSON.stringify({ status: { $eq: "paid" } });

/**
 * The filter panel writes its rules here rather than to the page-wide `filters`.
 * Opening a batch swaps this table for the detail view, whose loads panel reads
 * `filters` — a leftover batch rule would be handed to the loads endpoint, which
 * knows nothing about it.
 */
const AR_BATCH_HISTORY_FILTERS_PARAM = "batch_history_filters";

export interface ArBatchHistoryTableProps {
  /** Drill into a batch — the parent swaps this table for the batch detail view. */
  onOpenBatch: (batchUuid: string) => void;
}

/** The list's only order — newest first; the export repeats it. */
const AR_BATCH_HISTORY_SORT = "created_at:desc";

/**
 * Batch history — settled batches only. A batch lands here once it is `paid`, which is
 * exactly when For Review drops it. Search and the filter panel narrow within that set;
 * a Status rule is the one thing they cannot change, since `paid` is what makes a batch
 * belong to this tab at all.
 */
export function ArBatchHistoryTable({ onOpenBatch }: ArBatchHistoryTableProps) {
  const { onExport, onExportAll, isExportDisabled } = useTableExport(
    EXPORT_TABLE_KEYS.ar_batches,
    AR_BATCH_EXPORT_COLUMNS,
  );

  // Server-side search across the batch model's searchable fields — debounced,
  // so a keystroke isn't a request.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ar-batches",
    accountingArBatchesBatchesQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(AR_BATCH_HISTORY_FILTERS_PARAM);
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  // The tab's own clause is merged last so it wins: a Status rule from the panel
  // must not pull unsettled batches into Batch history, which would break the
  // partition with For Review described above.
  const filters = useMemo(
    () => mergeFiltersJson(panelFilters, AR_BATCH_HISTORY_FILTERS),
    [panelFilters],
  );

  const {
    rows,
    total,
    data: listData,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteArBatchesQuery({
    filters,
    search: search || undefined,
    sort: AR_BATCH_HISTORY_SORT,
    limit: 50,
  });

  /* Export sends the same request the list just made (minus paging) so the
     file holds exactly the batches on screen — the tab's own `paid` clause
     travels with it. Once the user narrows the list (panel filters or search)
     the Export button and dialog say how many rows the file will hold — the
     server total, `null` while it loads. */
  const exportQuery = useMemo<ExportQuery>(
    () => ({ filters: filters ?? null, search: search || null, sort: AR_BATCH_HISTORY_SORT }),
    [filters, search],
  );
  const isNarrowedByUser = rules.length > 0 || Boolean(search);
  const exportRowCount = isNarrowedByUser ? (listData ? total : null) : undefined;

  // "Remit payment" reads `company_factor.name` straight off the list row now — the
  // separate factors request this used to need is gone. The Company column joins
  // only while the page spans several companies.
  const showCompany = useShowCompanyColumn();
  // How many of each batch's invoices are in the accounting system (a batch
  // is never synced itself).
  const { connected: accountingConnected, systemName: syncSystemName } =
    useAccountingSyncListOffer();
  const showSyncColumn =
    accountingConnected ||
    rows.some(
      (row) =>
        (row.accounting_sync_summary?.synced ?? 0) + (row.accounting_sync_summary?.failed ?? 0) > 0,
    );
  const columns = useMemo(() => {
    const base = getArBatchHistoryColumns({ onOpenBatch, showCompany });
    return showSyncColumn
      ? withAccountingSyncSummaryColumn(base, (row) => row.accounting_sync_summary, {
          systemName: syncSystemName,
          after: "status",
        })
      : base;
  }, [onOpenBatch, showCompany, showSyncColumn, syncSystemName]);

  if (isError) {
    return (
      <ArQueryErrorAlert
        error={error}
        isFetching={isFetching}
        fallbackMessage="Failed to load batch history"
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  return (
    <DataGridTable
      tableId="ar-batch-history-table"
      columns={columns}
      data={rows}
      // Keyed by uuid so a selection survives a filter change and the ids the
      // grid hands back for a selection export are the uuids.
      getRowId={(row) => row.uuid}
      isLoading={isLoading}
      fetchNextPage={() => void fetchNextPage()}
      hasNextPage={Boolean(hasNextPage)}
      isFetchingNextPage={isFetchingNextPage}
      enableSelection
      onExport={(selectedRows, exportFilters, selectedRowIds) =>
        onExport(selectedRowIds ?? selectedRows.map((row) => row.uuid), exportFilters)
      }
      onExportAll={onExportAll}
      isExportDisabled={isExportDisabled}
      exportQuery={exportQuery}
      exportRowCount={exportRowCount}
      exportSelectionViaToolbar
      exportLabel="Export"
      renderToolbarLeft={() => <p className="text-lg font-semibold text-label">Batch history</p>}
      renderToolbarRight={() => (
        <SearchField
          value={searchInput}
          onChange={setSearchInput}
          aria-label="Search batch history"
          className="w-[240px]"
        />
      )}
      /* Before the export button and the gear — the toolbar reads
         filters → export → settings. */
      renderToolbarEnd={
        <QueryFilterButton
          config={queryConfig}
          isLoading={isConfigLoading}
          activeCount={activeFieldCount(rules)}
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          className="size-9 shadow-none"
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
      toolbarVariant="bar"
      compactLayout
    />
  );
}
