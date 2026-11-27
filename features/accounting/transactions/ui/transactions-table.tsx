"use client";

import React, { useMemo, useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { SegmentedControl, useShowCompanyColumn, type SegmentedControlOption } from "@/shared/ui";
import { Dialog, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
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
import type { TransactionDirection } from "@/shared/api/generated/models";
import { accountingLedgerTransactionsQueryConfig } from "@/shared/api/generated/accounting-—-ledger-transactions/accounting-—-ledger-transactions";

import { useInfiniteTransactionsQuery } from "../hooks/use-transactions-query";
import { useTransactionDetailQuery } from "../hooks/use-transaction-detail-query";
import { DIRECTION_LABELS, DIRECTION_VALUES } from "../lib/transaction-form.schema";
import { getTransactionColumns } from "./transactions-columns";
import { TransactionDetailSkeleton } from "./transaction-detail-skeleton";
import { TransactionDetailView } from "./transaction-detail-view";
import { TransactionFormDialog } from "./transaction-form-dialog";

/** All / Income / Expense segments for the toolbar's direction filter. */
/**
 * Fields this board owns through another control, kept out of the toolbar's
 * quick filters — the toolbar's Income / Expense segments already drive it.
 * Two controls over one filter contradict each other; they stay available in
 * the panel.
 */
const TRANSACTIONS_QUICK_FILTER_EXCLUDE = ["direction"];

const DIRECTION_FILTER_OPTIONS: SegmentedControlOption<TransactionDirection | "all">[] = [
  { value: "all", label: "All" },
  ...DIRECTION_VALUES.map((value) => ({ value, label: DIRECTION_LABELS[value] })),
];

/**
 * Ledger transactions list with a create action and an All / Income / Expense
 * segmented filter (routed through the unified `filters` envelope, so changing
 * it refetches). Clicking a row's Reference opens the transaction in a modal
 * (`Dialog` → `TransactionDetailView`, Figma 888:34805), which fetches the
 * single transaction by uuid via `use-transaction-detail-query`; the modal's
 * Files column is injected via `renderFiles`. Create reuses `TransactionForm`
 * via `TransactionFormDialog`.
 */
export interface TransactionsTableProps {
  /**
   * Files panel for the open transaction, injected from the app layer
   * (`FilesSection` lives in `features/files`; FSD bans feature→feature imports).
   */
  renderFiles?: (transactionUuid: string) => React.ReactNode;
}

export function TransactionsTable({ renderFiles }: TransactionsTableProps) {
  const [direction, setDirection] = useState<TransactionDirection | "all">("all");
  const canCreate = useCan(PERMISSIONS.LEDGER_CREATE);
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  // ── Filters / URL state ─────────────────────────────────────────────────
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "ledger-transactions",
    accountingLedgerTransactionsQueryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  const {
    isError: isListError,
    error: listError,
    refetch: refetchList,
    isFetching: isListFetching,
    rows,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useInfiniteTransactionsQuery({
    direction: direction === "all" ? undefined : direction,
    filters,
  });

  const detailQuery = useTransactionDetailQuery(selectedUuid);

  // The Company column joins only while the page spans several companies.
  const showCompany = useShowCompanyColumn();
  const columns = useMemo(() => getTransactionColumns({ showCompany }), [showCompany]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <DataGridTable
        tableId="transactions"
        toolbarVariant="bar"
        compactLayout
        autoHeight
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        onRowClick={(row) => setSelectedUuid(row.uuid)}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        renderToolbarLeft={() => (
          <div className="flex items-center gap-2">
            <SegmentedControl
              value={direction}
              onValueChange={setDirection}
              options={DIRECTION_FILTER_OPTIONS}
              ariaLabel="Filter by direction"
            />
            <QueryQuickFilters
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              exclude={TRANSACTIONS_QUICK_FILTER_EXCLUDE}
            />
          </div>
        )}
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
        renderToolbarAfterSettings={
          canCreate ? (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={() => setDialogOpen(true)}
            >
              <Plus className="mr-1.5 h-4 w-4" /> Create transaction
            </Button>
          ) : undefined
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load transactions"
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

      <Dialog open={Boolean(selectedUuid)} onOpenChange={(open) => !open && setSelectedUuid(null)}>
        <DialogContent
          showCloseButton={false}
          className="flex w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-[24px] border-line p-0 sm:max-w-[880px]"
        >
          <DialogTitle className="sr-only">Transaction details</DialogTitle>
          {detailQuery.isLoading ? (
            <TransactionDetailSkeleton />
          ) : detailQuery.isError ? (
            <div className="flex h-64 items-center justify-center px-6 text-sm text-label-secondary">
              Failed to load transaction.
            </div>
          ) : detailQuery.data ? (
            <TransactionDetailView
              data={detailQuery.data}
              onClose={() => setSelectedUuid(null)}
              filesSlot={renderFiles?.(detailQuery.data.uuid)}
            />
          ) : (
            <div className="flex h-64 items-center justify-center px-6 text-sm text-label-secondary">
              Transaction not found.
            </div>
          )}
        </DialogContent>
      </Dialog>

      <TransactionFormDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}

export default React.memo(TransactionsTable);
