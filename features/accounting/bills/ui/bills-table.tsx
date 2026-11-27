"use client";

import React, { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  AccountingSyncBulkButton,
  AccountingSyncDialog,
  withAccountingSyncColumn,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { BulkActionsDropdown } from "@/shared/ui/table-toolbar";
import { ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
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
import { accountingBillsBillsQueryConfig } from "@/shared/api/generated/accounting-—-bills/accounting-—-bills";

import { useInfiniteBillsQuery } from "../hooks/use-bills-query";
import { useDeleteBillMutation } from "../hooks/use-bill-mutations";
import { useBillsAccountingSync } from "../hooks/use-bills-accounting-sync";
import { isBillEditable } from "../model/status-config";
import type { BillRow } from "../model/bill";
import { getBillColumns } from "./bills-columns";

export interface BillsTableProps {
  batchUuid: string;
  onOpenBill: (billUuid: string) => void;
  /** Draft batch — enables selection + bulk delete and the "Add bill" button. */
  editable?: boolean;
  onAddBill?: () => void;
}

/** Bills inside a batch (Figma 918:39006): bar toolbar, read-only status pills
 * (transitions live in the bill detail), row click opens the bill. */
export function BillsTable({ batchUuid, onOpenBill, editable, onAddBill }: BillsTableProps) {
  // ── Filters / URL state ─────────────────────────────────────────────────
  // Endpoint is scoped to the parent batch; cache key includes the uuid so
  // different batches don't collide on a stale config.
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    `bills:${batchUuid}`,
    () => accountingBillsBillsQueryConfig(batchUuid),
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
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteBillsQuery(batchUuid, { filters });
  const deleteMutation = useDeleteBillMutation();
  const [bulkTargets, setBulkTargets] = useState<BillRow[] | null>(null);
  const canCreate = useCan(PERMISSIONS.BILLS_CREATE);
  const canDelete = useCan(PERMISSIONS.BILLS_DELETE);
  // Selection feeds the bulk actions — no point offering it without one of them.
  const canBulkDelete = Boolean(editable) && canDelete;
  const accountingSync = useBillsAccountingSync();
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);

  const handleBulkDelete = async () => {
    if (!bulkTargets) return;
    try {
      for (const bill of bulkTargets) {
        await deleteMutation.mutateAsync({ billUuid: bill.uuid, batchUuid });
      }
      showSuccessToast(`Deleted ${bulkTargets.length} bill${bulkTargets.length === 1 ? "" : "s"}.`);
      setBulkTargets(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  // Where each bill stands in the accounting system — there while a company
  // has one connected, or a row was synced before it was disconnected.
  const showSyncColumn = accountingSync.connected || rows.some((row) => row.accountingSync);
  const columns = useMemo(() => {
    const base = getBillColumns({ onOpenBill });
    return showSyncColumn
      ? withAccountingSyncColumn(base, (row) => row.accountingSync, {
          after: "status",
        })
      : base;
  }, [onOpenBill, showSyncColumn]);

  return (
    <>
      <DataGridTable
        tableId={`bills-in-batch-${batchUuid}`}
        flushToolbar
        toolbarVariant="bar"
        compactLayout
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        fetchNextPage={() => void fetchNextPage()}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        onRowClick={(row) => onOpenBill(row.uuid)}
        enableSelection={canBulkDelete || accountingSync.offered}
        renderBulkActions={
          canBulkDelete || accountingSync.offered
            ? (selected, _table, { clearSelection }) => (
                <>
                  {canBulkDelete ? (
                    <BulkActionsDropdown
                      selectedCount={selected.length}
                      onClearSelection={clearSelection}
                      customActions={[
                        {
                          key: "delete",
                          label: "Delete",
                          icon: <Trash2 className="h-4 w-4" />,
                          onClick: () => {
                            // Only draft bills are deletable; skip the rest.
                            const deletable = selected.filter((b) => isBillEditable(b.status));
                            if (deletable.length === 0) {
                              showErrorToast("Only draft bills can be deleted.");
                              return;
                            }
                            setBulkTargets(deletable);
                          },
                        },
                      ]}
                    />
                  ) : null}
                  {accountingSync.offered ? (
                    <AccountingSyncBulkButton
                      onSync={() =>
                        setSyncRequest(accountingSync.forBills(selected, clearSelection))
                      }
                    />
                  ) : null}
                </>
              )
            : undefined
        }
        /* `query-config.quick_filters` — the dimensions the backend ranks first
           for this entity. Renders nothing when it declares none. */
        renderToolbarLeft={() => (
          <QueryQuickFilters config={queryConfig} rules={rules} onChange={setRules} />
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
          editable && onAddBill && canCreate ? (
            <Button
              className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
              onClick={onAddBill}
            >
              <Plus className="mr-1.5 size-4" />
              Add bill
            </Button>
          ) : undefined
        }
        renderBeforeBody={
          <>
            <QueryFilterError
              isError={isListError}
              error={listError}
              fallback="Failed to load this list"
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
        open={bulkTargets !== null}
        onOpenChange={(open) => !open && setBulkTargets(null)}
        contentClassName="sm:max-w-sm"
        title={
          <>
            Delete {bulkTargets?.length ?? 0} bill{bulkTargets?.length === 1 ? "" : "s"}?
          </>
        }
        description="This soft-deletes the selected draft bills and their line items, deductions and links."
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
        onConfirm={handleBulkDelete}
      />

      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </>
  );
}

export default React.memo(BillsTable);
