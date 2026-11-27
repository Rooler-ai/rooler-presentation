"use client";

import { useCallback, useMemo, useState } from "react";
import { MoreHorizontal, Plus, Trash2 } from "lucide-react";

import {
  AccountingSyncBulkButton,
  AccountingSyncDialog,
  withAccountingSyncSummaryColumn,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { accountingEmployeePayRunsEmployeePayRunsQueryConfig } from "@/shared/api/generated/accounting-employee-pay-runs/accounting-employee-pay-runs";
import type { EmployeePayRunRead } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { formatMoney, formatServerDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  InlineNoteCell,
  SearchField,
  companyColumn,
  showApiErrorToast,
  showSuccessToast,
  toolbarIconButtonClass,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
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
  useDeleteEmployeePayRunMutation,
  useInfiniteEmployeePayRunsQuery,
  useUpdateEmployeePayRunMutation,
} from "../hooks/use-employee-pay-runs";
import { useStatementListAccountingSync } from "../hooks/use-statement-accounting-sync";
import { payMonthLabel } from "../lib/month";
import { PayRunStatusBadge } from "./pay-run-status-badge";

/**
 * The run's note, edited in place (`InlineNoteCell`) as on a driver payroll
 * run. A note is taken only while the run is pending. Notes is the last
 * column, and a row with an action has the table's "…" overlay on its right
 * edge — `reserveEnd` keeps the note and its pen clear of it.
 */
function NotesCell({
  run,
  onSave,
  reserveEnd,
}: {
  run: EmployeePayRunRead;
  onSave: (runUuid: string, notes: string | null) => Promise<boolean>;
  reserveEnd: boolean;
}) {
  const canUpdate = useCan(PERMISSIONS.EMPLOYEE_PAY_UPDATE) && run.status === "pending";
  return (
    <div className={reserveEnd ? "w-full min-w-0 pr-16" : "w-full min-w-0"}>
      <InlineNoteCell
        note={run.notes}
        canEdit={canUpdate}
        ariaLabel="Run note"
        onSave={(notes) => onSave(run.uuid, notes)}
      />
    </div>
  );
}

const money = (value: string, className = "text-label") => (
  <span className={`text-sm tabular-nums ${className}`}>{formatMoney(value)}</span>
);

const getColumns = ({
  showCompany,
  onSaveNotes,
  hasRowActions,
}: {
  showCompany: boolean;
  onSaveNotes: (runUuid: string, notes: string | null) => Promise<boolean>;
  /** The row gets the table's "…" overlay — its Notes cell keeps clear of it. */
  hasRowActions: (run: EmployeePayRunRead) => boolean;
}): ColumnDef<EmployeePayRunRead>[] => [
  {
    id: "settlement_number",
    accessorKey: "settlement_number",
    header: "Settlement",
    cell: ({ row }) => (
      <span className="text-sm font-medium text-label">
        {row.original.settlement_number ?? "Draft run"}
      </span>
    ),
    size: 170,
    minSize: 140,
    enableHiding: false,
    enableSorting: false,
  },
  ...(showCompany
    ? [companyColumn<EmployeePayRunRead>((run) => run.company, { enableSorting: false })]
    : []),
  {
    id: "period",
    header: "Pay period",
    cell: ({ row }) => (
      <span className="text-sm text-label">{payMonthLabel(row.original.month)}</span>
    ),
    size: 170,
    minSize: 140,
    enableSorting: false,
  },
  {
    id: "status",
    header: "Status",
    cell: ({ row }) => <PayRunStatusBadge status={row.original.status} />,
    size: 140,
    minSize: 120,
    enableSorting: false,
  },
  {
    // When the run was marked paid — Drivers payable's Batches has the same
    // column. A timestamp (the click), shown as the reader's day.
    id: "paid_at",
    header: "Paid on",
    cell: ({ row }) =>
      row.original.paid_at ? (
        <span className="text-sm text-label">{formatServerDate(row.original.paid_at)}</span>
      ) : (
        <span className="text-sm text-label-tertiary">—</span>
      ),
    size: 120,
    minSize: 100,
    enableSorting: false,
  },
  {
    id: "statement_count",
    header: "Employees",
    cell: ({ row }) => (
      <span className="text-sm tabular-nums text-label">{row.original.statement_count}</span>
    ),
    size: 130,
    minSize: 120,
    enableSorting: false,
  },
  {
    id: "settled_count",
    header: "Settled",
    cell: ({ row }) => (
      <span className="text-sm tabular-nums text-label-secondary">
        {row.original.settled_count} of {row.original.statement_count}
      </span>
    ),
    size: 110,
    minSize: 90,
    enableSorting: false,
  },
  {
    id: "total_gross",
    header: "Gross",
    cell: ({ row }) => money(row.original.total_gross),
    size: 120,
    minSize: 100,
    enableSorting: false,
  },
  {
    id: "total_deductions",
    header: "Deductions",
    cell: ({ row }) => money(row.original.total_deductions, "text-label-secondary"),
    size: 140,
    minSize: 130,
    enableSorting: false,
  },
  {
    id: "total_net",
    header: "Net",
    cell: ({ row }) => money(row.original.total_net, "font-medium text-label"),
    size: 120,
    minSize: 100,
    enableSorting: false,
  },
  {
    id: "created_by",
    header: "Created by",
    cell: ({ row }) => (
      <span className="block truncate text-sm text-label-secondary">
        {row.original.created_by?.full_name || "—"}
      </span>
    ),
    size: 170,
    minSize: 130,
    enableSorting: false,
  },
  {
    id: "created_at",
    header: "Created",
    cell: ({ row }) => (
      <span className="text-sm text-label-secondary">
        {formatServerDate(row.original.created_at)}
      </span>
    ),
    size: 120,
    minSize: 100,
    enableSorting: false,
  },
  {
    id: "notes",
    header: "Notes",
    // Last, so the figures stay together and the widest column takes the tail.
    cell: ({ row }) => (
      <NotesCell run={row.original} onSave={onSaveNotes} reserveEnd={hasRowActions(row.original)} />
    ),
    size: 240,
    minSize: 160,
    enableSorting: false,
  },
];

export interface EmployeePayRunsTableProps {
  /** Open a run's page. */
  onOpenRun: (runUuid: string) => void;
  /** Open the "New pay run" page. */
  onCreateRun: () => void;
}

/**
 * Employees payable → Batches: the pay runs of office employees,
 * the newest month first — the employees' counterpart of the drivers' Batches
 * table, column for column where the data is the same. A row opens the run;
 * a pending run with nothing settled can be deleted from its "…" menu.
 */
export function EmployeePayRunsTable({ onOpenRun, onCreateRun }: EmployeePayRunsTableProps) {
  const canUpdate = useCan(PERMISSIONS.EMPLOYEE_PAY_UPDATE);
  const [pendingDelete, setPendingDelete] = useState<EmployeePayRunRead | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "employee-pay-runs",
    accountingEmployeePayRunsEmployeePayRunsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules("employee_runs_filters");
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const {
    rows,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteEmployeePayRunsQuery({ filters, search: search || undefined });

  const deleteMutation = useDeleteEmployeePayRunMutation();
  const { mutateAsync: updateRun } = useUpdateEmployeePayRunMutation();
  const onSaveNotes = useCallback(
    async (runUuid: string, notes: string | null) => {
      try {
        await updateRun({ runUuid, notes });
        return true;
      } catch (error) {
        showApiErrorToast(error, "Could not save the note.");
        return false;
      }
    },
    [updateRun],
  );

  // How many of each run's statements are in the accounting system (QuickBooks),
  // as on Drivers payable's Batches; Sync for the checked runs — every
  // statement on them — when the user may update employee pay.
  const accountingSync = useStatementListAccountingSync();
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);
  const showSyncColumn =
    accountingSync.connected ||
    rows.some(
      (row) =>
        (row.accounting_sync_summary?.synced ?? 0) + (row.accounting_sync_summary?.failed ?? 0) > 0,
    );
  const syncSystemName = accountingSync.systemName;

  // The one row action is Delete: a pending run with nothing settled, for whoever
  // may update employee pay (a hand-locked statement on it is refused too — the
  // run page knows its statements; here the backend's message says which).
  const hasRowActions = useCallback(
    (run: EmployeePayRunRead) => canUpdate && run.status === "pending" && run.settled_count === 0,
    [canUpdate],
  );

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(() => {
    const base = getColumns({ showCompany, onSaveNotes, hasRowActions });
    return showSyncColumn
      ? withAccountingSyncSummaryColumn(base, (row) => row.accounting_sync_summary, {
          systemName: syncSystemName,
          // At the end of the row, after its figures — Notes keeps the tail.
          after: "created_at",
        })
      : base;
  }, [showCompany, onSaveNotes, hasRowActions, showSyncColumn, syncSystemName]);

  const handleDelete = () => {
    if (!pendingDelete) return;
    deleteMutation.mutate(pendingDelete.uuid, {
      onSuccess: () => showSuccessToast("Payroll run deleted."),
      onError: (error) => showApiErrorToast(error, "Could not delete the run."),
    });
    setPendingDelete(null);
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <DataGridTable
        tableId="employee-pay-runs-table"
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        onRowClick={(row) => onOpenRun(row.uuid)}
        enableSelection={accountingSync.offered}
        renderBulkActions={
          accountingSync.offered
            ? (selected, _table, { clearSelection }) => (
                <AccountingSyncBulkButton
                  onSync={() => setSyncRequest(accountingSync.forRuns(selected, clearSelection))}
                />
              )
            : undefined
        }
        renderRowActions={(row) =>
          // Delete only, and only while the run is pending with nothing settled
          // (the backend refuses any other) — no trigger for an empty menu.
          hasRowActions(row) ? (
            <div className="flex justify-end">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground"
                    aria-label="Row actions"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => setPendingDelete(row)}
                  >
                    <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : null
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
            <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
          </div>
        )}
        renderToolbarRight={() => (
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            aria-label="Search payroll runs"
            className="w-[240px]"
          />
        )}
        renderToolbarAfterSettings={
          canUpdate ? (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={onCreateRun}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              New payroll run
            </Button>
          ) : undefined
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isError}
              error={error}
              fallback="Failed to load payroll runs"
              onRetry={() => void refetch()}
              isRetrying={isFetching}
            />
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          </>
        }
        emptyState={
          <p className="py-8 text-center text-sm text-label-tertiary">
            {rules.length > 0 || search
              ? "No payroll runs match."
              : "No payroll runs yet. A run gathers the people paid for a month — create one to pay them."}
          </p>
        }
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={<>Delete {pendingDelete?.settlement_number ?? "this payroll run"}?</>}
        description="The statements on it come off the run; each month keeps its figures, advances, charges and statement number, and can be put on another run. A run holding a settled statement is refused — recall those first."
        confirmLabel="Delete run"
        onConfirm={handleDelete}
      />

      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </div>
  );
}
