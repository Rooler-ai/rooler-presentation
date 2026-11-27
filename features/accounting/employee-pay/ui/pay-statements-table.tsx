"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Lock, MoreHorizontal, Trash2 } from "lucide-react";

import {
  AccountingSyncBulkButton,
  AccountingSyncDialog,
  withAccountingSyncColumn,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { EMPLOYEE_PAY_TYPE_LABELS } from "@/entities/employee";
import { accountingEmployeePayStatementsEmployeePayStatementsQueryConfig } from "@/shared/api/generated/accounting-employee-pay-statements/accounting-employee-pay-statements";
import type { EmployeePayLine } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { formatMoney, formatServerDate } from "@/shared/lib/format";
import {
  COMPANY_COLUMN_ID,
  COMPANY_SORT_FIELD,
  ConfirmDialog,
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
  withServerSortability,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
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
  useInfiniteEmployeePayStatementsQuery,
  useRemoveEmployeePayStatementMutation,
} from "../hooks/use-employee-pay-runs";
import { useStatementListAccountingSync } from "../hooks/use-statement-accounting-sync";
import { deductionsOf } from "../lib/charges";
import { payMonthLabel } from "../lib/month";
import { PayRunStatusBadge, PayStatementStatusBadge } from "./pay-run-status-badge";

/** The `paid` quick filter in a statement's own words. */
const QUICK_FILTER_LABELS = { paid: "Status" };
const QUICK_FILTER_OPTIONS = {
  paid: [
    { value: "true", label: "Settled" },
    { value: "false", label: "Unsettled" },
  ],
};
const RUN_PAGE_EXCLUDED = ["pay_run.uuid"];

/**
 * column.id → the backend's sort field. A column sorts only when the list's
 * `query-config.sortable` names its field, so the figures that exist only on a
 * built line (the payout, a commission that still follows its loads) stay
 * unsortable without being listed here.
 */
const STATEMENT_SORT_FIELDS: SortFieldMap = {
  statement_number: "statement_number",
  [COMPANY_COLUMN_ID]: COMPANY_SORT_FIELD,
  period: "month",
  status: "paid",
  pay_type: "pay_type",
  settled_at: "paid_on",
};

const money = (value: string | undefined, className = "text-label") => (
  <span className={`text-sm tabular-nums ${className}`}>{formatMoney(value ?? "0")}</span>
);

const getColumns = ({
  showCompany,
  showRun,
}: {
  showCompany: boolean;
  /** The run and its status — only across runs; inside one run they repeat. */
  showRun: boolean;
}): ColumnDef<EmployeePayLine>[] => [
  {
    id: "statement_number",
    // An accessor is what lets the grid sort a column at all; the order itself
    // is the server's (`STATEMENT_SORT_FIELDS`).
    accessorFn: (row) => row.statement_number ?? "",
    header: "Statement",
    cell: ({ row }) => (
      <span className="text-sm font-medium text-label">{row.original.statement_number ?? "—"}</span>
    ),
    size: 140,
    minSize: 120,
    enableHiding: false,
    enableSorting: false,
  },
  {
    id: "employee",
    header: "Employee",
    cell: ({ row }) => (
      <span className="block truncate text-sm text-label">
        {row.original.employee.full_name || "—"}
      </span>
    ),
    size: 200,
    minSize: 160,
    enableSorting: false,
  },
  ...(showCompany
    ? [companyColumn<EmployeePayLine>((line) => line.company, { enableSorting: false })]
    : []),
  ...(showRun
    ? [
        {
          id: "run_number",
          header: "Run",
          cell: ({ row }) => (
            <span className="text-sm text-label">
              {row.original.pay_run?.settlement_number ?? "—"}
            </span>
          ),
          size: 140,
          minSize: 120,
          enableSorting: false,
        } satisfies ColumnDef<EmployeePayLine>,
        {
          id: "period",
          accessorFn: (row) => row.month,
          header: "Pay period",
          cell: ({ row }) => (
            <span className="text-sm text-label">{payMonthLabel(row.original.month)}</span>
          ),
          size: 150,
          minSize: 130,
          enableSorting: false,
        } satisfies ColumnDef<EmployeePayLine>,
        {
          id: "run_status",
          header: "Run status",
          cell: ({ row }) => <PayRunStatusBadge status={row.original.pay_run?.status} />,
          size: 130,
          minSize: 110,
          enableSorting: false,
        } satisfies ColumnDef<EmployeePayLine>,
      ]
    : []),
  {
    id: "status",
    accessorFn: (row) => (row.paid ? 1 : 0),
    header: "Status",
    cell: ({ row }) => (
      <span className="flex items-center gap-1.5">
        <PayStatementStatusBadge settled={row.original.paid} />
        {/* Locked by hand — the list carries `lock` as the statement's read does. */}
        {row.original.lock ? (
          <span className="text-label-tertiary" title="Locked">
            <Lock className="size-3.5" aria-hidden />
            <span className="sr-only">Locked</span>
          </span>
        ) : null}
      </span>
    ),
    size: 130,
    minSize: 110,
    enableSorting: false,
  },
  {
    id: "pay_type",
    accessorFn: (row) => row.pay_type,
    header: "Contract",
    cell: ({ row }) => (
      <span className="text-sm text-label-secondary">
        {EMPLOYEE_PAY_TYPE_LABELS[row.original.pay_type] ?? "—"}
      </span>
    ),
    size: 120,
    minSize: 100,
    enableSorting: false,
  },
  {
    id: "total_gross",
    header: "Earnings",
    cell: ({ row }) => money(row.original.gross_pay),
    size: 120,
    minSize: 100,
    enableSorting: false,
  },
  {
    id: "total_deductions",
    header: "Deductions",
    cell: ({ row }) => money(deductionsOf(row.original), "text-label-secondary"),
    size: 140,
    minSize: 130,
    enableSorting: false,
  },
  {
    id: "total_net",
    header: "Payout",
    cell: ({ row }) =>
      money(
        row.original.net,
        Number(row.original.net) < 0 ? "font-medium text-status-red" : "font-medium text-label",
      ),
    size: 120,
    minSize: 100,
    enableSorting: false,
  },
  {
    id: "settled_at",
    accessorFn: (row) => row.paid_on ?? "",
    header: "Settled at",
    cell: ({ row }) => (
      <span className="text-sm text-label-secondary">
        {row.original.paid ? formatServerDate(row.original.paid_on ?? row.original.paid_at) : "—"}
      </span>
    ),
    size: 120,
    minSize: 100,
    enableSorting: false,
  },
];

export interface EmployeePayStatementsTableProps {
  /** One run's statements; omit for the statements of every run. */
  runUuid?: string;
  /** Open a statement's page. Rows without a statement uuid are not clickable. */
  onOpenStatement: (line: EmployeePayLine) => void;
  /**
   * Statements can be taken off the run: the run is pending and the viewer
   * holds `employee_pay:update`.
   */
  editable?: boolean;
  /** Fill the parent's height (the tab) instead of sizing to the rows (a run's page). */
  fillHeight?: boolean;
  /** A control after the toolbar's settings — the run's "Add employees". */
  toolbarAfterSettings?: ReactNode;
}

/**
 * The statements of office employees — one person's month on a pay run each —
 * as the drivers' Statements table is: in a run's page (its statements) and in
 * Employees payable → Statements (every run's). A row opens the
 * statement.
 */
export function EmployeePayStatementsTable({
  runUuid,
  onOpenStatement,
  editable = false,
  fillHeight = false,
  toolbarAfterSettings,
}: EmployeePayStatementsTableProps) {
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim());

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "employee-pay-statements",
    accountingEmployeePayStatementsEmployeePayStatementsQueryConfig,
  );
  // A run's page and the tab are different routes, but one key each keeps a
  // shared link from carrying one list's filters into the other.
  const { rules, setRules } = useUrlFilterRules(
    runUuid ? "run_statements_filters" : "employee_statements_filters",
  );
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(
    STATEMENT_SORT_FIELDS,
    runUuid ? "run_statements_sort" : "employee_statements_sort",
  );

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
  } = useInfiniteEmployeePayStatementsQuery({
    run_uuid: runUuid,
    filters,
    sort: sortParam,
    search: search || undefined,
  });

  const removeMutation = useRemoveEmployeePayStatementMutation();
  const [removing, setRemoving] = useState<EmployeePayLine | null>(null);

  // Where each statement stands in the accounting system (QuickBooks), as on
  // the drivers' statements: the column while a company has a connection or a
  // row already has a record; Sync for the checked rows when the user may update.
  const accountingSync = useStatementListAccountingSync();
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);
  const showSyncColumn = accountingSync.connected || rows.some((row) => row.accounting_sync);

  const showCompany = useShowCompanyColumn();
  const columns = useMemo(() => {
    const base = withServerSortability(
      getColumns({ showCompany: showCompany && !runUuid, showRun: !runUuid }),
      STATEMENT_SORT_FIELDS,
      queryConfig?.sortable,
    );
    // At the end of the row, after its figures and dates.
    return showSyncColumn ? withAccountingSyncColumn(base, (row) => row.accounting_sync) : base;
  }, [showCompany, runUuid, queryConfig?.sortable, showSyncColumn]);

  return (
    <div
      className={
        fillHeight
          ? "flex h-full min-h-0 flex-col"
          : "flex max-h-[min(640px,60vh)] min-h-[160px] flex-col"
      }
    >
      <DataGridTable
        tableId={runUuid ? "employee-pay-run-statements" : "employee-pay-statements"}
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        estimatedRowHeight={44}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
        columns={columns}
        data={rows}
        serverSorting={{ sorting, onSortingChange }}
        getRowId={(row) => row.uuid ?? `${row.employee.uuid}|${row.company.uuid}|${row.month}`}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        onRowClick={(row) => (row.uuid ? onOpenStatement(row) : undefined)}
        enableSelection={accountingSync.offered}
        renderBulkActions={
          accountingSync.offered
            ? (selected, _table, { clearSelection }) => (
                <AccountingSyncBulkButton
                  onSync={() =>
                    setSyncRequest(accountingSync.forStatements(selected, clearSelection))
                  }
                />
              )
            : undefined
        }
        renderRowActions={(row) =>
          // Off the run: only an unsettled, unlocked statement of a pending run.
          editable && row.uuid && !row.paid && !row.lock && row.can_edit !== false ? (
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
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => setRemoving(row)}
                  >
                    <Trash2 className="mr-2 h-3.5 w-3.5" /> Remove from run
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
            <QueryQuickFilters
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              options={QUICK_FILTER_OPTIONS}
              labels={QUICK_FILTER_LABELS}
              // Inside a run its own filter would only ever match everything.
              exclude={runUuid ? RUN_PAGE_EXCLUDED : undefined}
            />
          </div>
        )}
        renderToolbarRight={() => (
          <SearchField
            value={searchInput}
            onChange={setSearchInput}
            aria-label="Search statements"
            className="w-[240px]"
          />
        )}
        renderToolbarAfterSettings={toolbarAfterSettings}
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isError}
              error={error}
              fallback="Failed to load statements"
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
              ? "No statements match."
              : runUuid
                ? "Nobody is on this run yet."
                : "No statements yet. A statement appears when a person's month is put on a payroll run."}
          </p>
        }
      />

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={<>Remove {removing?.employee.full_name || "this person"} from the run?</>}
        description="The month comes off this run and keeps its figures, advances, charges and statement number. It can be put on a run again."
        confirmLabel="Remove"
        onConfirm={() => {
          if (removing?.uuid) {
            removeMutation.mutate(removing.uuid, {
              onSuccess: () => showSuccessToast("Removed from the run."),
              onError: (error) => showApiErrorToast(error, "Could not remove the statement."),
            });
          }
          setRemoving(null);
        }}
      />

      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </div>
  );
}
