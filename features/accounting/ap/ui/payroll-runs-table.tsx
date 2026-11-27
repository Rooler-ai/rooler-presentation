"use client";

import React, { useCallback, useMemo, useState } from "react";
import { Plus } from "lucide-react";

import {
  AccountingSyncBulkButton,
  AccountingSyncDialog,
  withAccountingSyncSummaryColumn,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { useDebouncedValue } from "@/shared/hooks";
import { getApiErrorMessage } from "@/shared/lib/errors";
import {
  ConfirmDialog,
  SearchField,
  showErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import {
  QueryFilterButton,
  QueryFilterError,
  QueryFilterPanel,
  QueryQuickFilter,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { accountingApV2PayrollRunsQueryConfig } from "@/shared/api/generated/accounting-—-ap-v2-payroll-runs/accounting-—-ap-v2-payroll-runs";

export type PayrollRunCreateMode = "trip" | "driver";
import {
  PayrollRunStatus,
  type ExportQuery,
  type PayrollRunStatus as PayrollRunStatusType,
} from "@/shared/api/generated/models";

import { useInfinitePayrollRunsQuery } from "../hooks/use-payroll-runs-query";
import { useSettlementListAccountingSync } from "../hooks/use-settlement-list-accounting-sync";
import { payrollRunsExportQuery } from "../lib/list-params";
import {
  useDeletePayrollRunMutation,
  useUpdatePayrollRunMutation,
} from "../hooks/use-payroll-run-mutations";
import { PAYROLL_RUN_DELETABLE_STATUSES, PAYROLL_RUN_STATUS_CONFIG } from "../model/status-config";
import type { PayrollRunRow } from "../model/payroll-run";
import { getColumns, RowActions } from "./columns";

export interface PayrollRunsTableProps {
  /** Navigate to a run's detail route. */
  onOpenRun: (runUuid: string) => void;
  /** Navigate to the create-run page for the chosen mode (by trip / by driver). */
  onCreateRun: (mode: PayrollRunCreateMode) => void;
  /** Optional `app/`-supplied toolbar wrapper (section tabs / command bar). */
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
  /** Toolbar "Export", supplied by the app layer via `useTableExport` (features
   * don't import data-export). Called with the list's own query. */
  onExportAll?: (
    filters?: Record<string, unknown>,
    query?: ExportQuery,
    rowCount?: number | null,
  ) => void;
  /** The ticked runs only, by uuid — on the toolbar Export button. */
  onExport?: (selectedRowUuids: string[], filters?: Record<string, unknown>) => void;
  isExportDisabled?: boolean;
  /**
   * Query-param the filter panel reads/writes. Override when another filterable
   * table shares the route (the AP tabs), so one tab's `?filters=` is not read
   * by the other — its fields belong to a different endpoint.
   */
  filtersParamKey?: string;
}

const STATUS_OPTIONS = Object.values(PayrollRunStatus);

export function PayrollRunsTable({
  onOpenRun,
  onCreateRun,
  renderToolbar,
  onExportAll,
  onExport,
  isExportDisabled,
  filtersParamKey,
}: PayrollRunsTableProps) {
  const [status, setStatus] = useState<PayrollRunStatusType | "all">("all");
  const [pendingDelete, setPendingDelete] = useState<PayrollRunRow | null>(null);
  const canCreate = useCan(PERMISSIONS.AP_PAYROLL_CREATE);
  const canDeleteRuns = useCan(PERMISSIONS.AP_PAYROLL_DELETE);

  // Server-side search across the run's searchable fields — debounced, so a
  // keystroke isn't a request.
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  // ── Filters / URL state ─────────────────────────────────────────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ap-payroll-runs",
    accountingApV2PayrollRunsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules(filtersParamKey);
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const listParams = useMemo(
    () => ({
      status: status === "all" ? undefined : status,
      filters,
      search: search || undefined,
    }),
    [status, filters, search],
  );
  // Export sends the list's own query, so the file holds the runs on screen.
  const exportQuery = useMemo(() => payrollRunsExportQuery(listParams), [listParams]);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    total,
    data: listData,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfinitePayrollRunsQuery(listParams);
  // Once the user narrows the list (panel filters or search) the Export button
  // and dialog carry its server total — `null` while it loads. A status tab
  // alone is not narrowing.
  const exportRowCount =
    rules.length > 0 || Boolean(search) ? (listData ? total : null) : undefined;

  // Checked runs go to the accounting system as the settlements they hold.
  const accountingSync = useSettlementListAccountingSync();
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);

  const deleteMutation = useDeletePayrollRunMutation();

  const onRequestDelete = useCallback((row: PayrollRunRow) => setPendingDelete(row), []);

  const handleDelete = () => {
    if (!pendingDelete) return;
    deleteMutation.mutate(pendingDelete.uuid, {
      onSuccess: () => showSuccessToast("Payroll run deleted."),
      onError: (error) => showErrorToast(getApiErrorMessage(error, "Could not delete the run.")),
    });
    setPendingDelete(null);
  };

  const columnActions = useMemo(() => ({ onRequestDelete }), [onRequestDelete]);
  // The one row action is Delete, on a pending run for whoever may delete. The
  // overlay sits over the row's right edge, so the Notes cell keeps clear of it.
  const hasRowActions = useCallback(
    (row: PayrollRunRow) => canDeleteRuns && PAYROLL_RUN_DELETABLE_STATUSES.includes(row.status),
    [canDeleteRuns],
  );

  // Inline note edit from the Notes cell. Resolves whether it saved, so the cell
  // stays open (with the typed text) when the PATCH is refused.
  const { mutateAsync: updateRun } = useUpdatePayrollRunMutation();
  const onUpdateNotes = useCallback(
    async (runUuid: string, notes: string | null) => {
      try {
        await updateRun({ runUuid, data: { notes } });
        return true;
      } catch (error) {
        showErrorToast(getApiErrorMessage(error, "Could not save the note."));
        return false;
      }
    },
    [updateRun],
  );

  // The Company column joins only while the page spans several companies.
  const showCompany = useShowCompanyColumn();
  // How many of each run's settlements are in the accounting system.
  const showSyncColumn =
    accountingSync.connected ||
    rows.some(
      (row) =>
        (row.accounting_sync_summary?.synced ?? 0) + (row.accounting_sync_summary?.failed ?? 0) > 0,
    );
  const syncSystemName = accountingSync.systemName;
  const columns = useMemo(() => {
    const base = getColumns({ onUpdateNotes, showCompany, hasRowActions });
    return showSyncColumn
      ? withAccountingSyncSummaryColumn(base, (row) => row.accounting_sync_summary, {
          systemName: syncSystemName,
          // At the end of the row, after its figures — Notes keeps the tail.
          after: "created_at",
        })
      : base;
  }, [onUpdateNotes, showCompany, hasRowActions, showSyncColumn, syncSystemName]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <DataGridTable
        tableId="ap-payroll-runs-table"
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        enableSelection
        toolbarVariant="bar"
        compactLayout
        onRowClick={(row) => onOpenRun(row.uuid)}
        // Only a row that has an action gets the overlay: an empty one still
        // covered the Notes cell's pen and opened the run instead.
        renderRowActions={(row) =>
          hasRowActions(row) ? <RowActions row={row} actions={columnActions} /> : null
        }
        renderToolbar={renderToolbar}
        onExportAll={onExportAll}
        /* One Export on the toolbar: ticked rows export as themselves (uuids,
           no query); otherwise the list's own query. Rows are keyed by uuid,
           so a selection survives a filter change. */
        onExport={
          onExport
            ? (selected, filters, selectedRowIds) =>
                onExport(selectedRowIds ?? selected.map((row) => row.uuid), filters)
            : undefined
        }
        isExportDisabled={isExportDisabled}
        exportQuery={exportQuery}
        exportRowCount={exportRowCount}
        exportSelectionViaToolbar
        // The checked runs' own bar — the export stays on the toolbar button.
        renderBulkActions={
          accountingSync.offered
            ? (selected, _table, { clearSelection }) => (
                <AccountingSyncBulkButton
                  onSync={() => setSyncRequest(accountingSync.forRuns(selected, clearSelection))}
                />
              )
            : undefined
        }
        renderToolbarLeft={() => (
          <div className="flex items-center gap-2">
            <QueryFilterButton
              config={queryConfig}
              isLoading={isConfigLoading}
              activeCount={activeFieldCount(rules)}
              open={filtersOpen}
              onOpenChange={setFiltersOpen}
              className={toolbarIconButtonClass}
            />
            <QueryQuickFilter
              config={queryConfig}
              field="period_start"
              rules={rules}
              onChange={setRules}
            />
            <Select
              value={status}
              onValueChange={(value) => setStatus(value as PayrollRunStatusType | "all")}
            >
              <SelectTrigger
                className="h-9 w-[200px] rounded-[10px] border-line shadow-none"
                aria-label="Filter by status"
              >
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {PAYROLL_RUN_STATUS_CONFIG[option].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        renderToolbarRight={() => (
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            aria-label="Search batches"
            className="w-[240px]"
          />
        )}
        renderToolbarAfterSettings={
          canCreate ? (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => onCreateRun("trip")}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              New payroll run
            </Button>
          ) : undefined
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load payroll runs"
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

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={<>Delete {pendingDelete?.settlement_number ?? "this payroll run"}?</>}
        description="This soft-deletes the run and every driver settlement attached to it, and cannot be undone from the UI. A run holding a settled or locked statement is refused — recall or unlock those first."
        confirmLabel="Delete run"
        onConfirm={handleDelete}
      />

      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </div>
  );
}

export default React.memo(PayrollRunsTable);
