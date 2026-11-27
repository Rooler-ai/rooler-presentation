"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { DataGridTable, RowActionButtons } from "@/shared/ui/data-grid-table";
import { ConfirmDialog, ProgressCell, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import type { BillBalanceLinkRead } from "@/shared/api/generated/models";

import {
  useBillBalanceLinksQuery,
  useDeleteBillBalanceLinkMutation,
} from "../../hooks/use-bill-balance-links";
import { formatBillDate, formatBillMoney } from "../../lib/formatters";
import { ApplyBalancePanel } from "./apply-balance-panel";

interface BalanceLinksSectionProps {
  billUuid: string;
  batchUuid: string;
  editable: boolean;
}

/**
 * The balance installments this bill has applied, styled like the driver
 * rail's `DriverBalancesSection` — same `ProgressCell` for installment
 * progress, same Account/Progress/Remaining/Paid/Amount shape — now that
 * `BillBalanceLinkRead.installment` carries the same `InstallmentRead` the
 * driver rail already renders a progress bar from.
 *
 * Was a raw `balance_uuid` + hand-typed amount against an unscoped picker
 * that listed every open balance company-wide (driver and vendor alike).
 * Replaced with `ApplyBalancePanel`, which lists only this bill's vendor's
 * own open balances via `GET /balance-candidates` and derives the amount
 * server-side — see that file for why.
 */
export function BalanceLinksSection({ billUuid, batchUuid, editable }: BalanceLinksSectionProps) {
  const [mode, setMode] = useState<"attached" | "add">("attached");
  const { rows, isLoading } = useBillBalanceLinksQuery(billUuid);
  const deleteMutation = useDeleteBillBalanceLinkMutation();
  const [deleteTarget, setDeleteTarget] = useState<BillBalanceLinkRead | null>(null);
  const [bulkTargets, setBulkTargets] = useState<BillBalanceLinkRead[] | null>(null);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync({ billUuid, batchUuid, linkUuid: deleteTarget.uuid });
      showSuccessToast("Balance link removed.");
      setDeleteTarget(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleBulkDelete = async () => {
    if (!bulkTargets) return;
    try {
      for (const link of bulkTargets) {
        await deleteMutation.mutateAsync({ billUuid, batchUuid, linkUuid: link.uuid });
      }
      showSuccessToast(`Removed ${bulkTargets.length} link${bulkTargets.length === 1 ? "" : "s"}.`);
      setBulkTargets(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const columns = useMemo<ColumnDef<BillBalanceLinkRead>[]>(
    () => [
      {
        id: "account",
        accessorFn: (row) => row.installment?.balance?.financial_type?.name ?? "",
        header: "Account",
        // No schedule at all (ad-hoc escrow) → no `installment` on the link, so
        // there's nothing here to name it by — same gap the picker has.
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.installment?.balance?.financial_type?.name ?? "—"}
          </span>
        ),
        size: 180,
        minSize: 140,
      },
      {
        id: "progress",
        header: "Progress",
        cell: ({ row }) => {
          const installment = row.original.installment;
          if (!installment) return <span className="text-muted-foreground">—</span>;
          return (
            <div className="flex w-full min-w-0 items-center gap-2">
              <ProgressCell
                size="md"
                done={installment.installment_number}
                total={installment.total_installments}
                className="min-w-0 flex-1"
              />
              {installment.is_last ? (
                <span className="shrink-0 text-xs text-label-tertiary">final</span>
              ) : null}
            </div>
          );
        },
        size: 220,
        minSize: 170,
        enableSorting: false,
      },
      {
        id: "remaining",
        header: "Remaining",
        cell: ({ row }) => (
          <span className="tabular-nums text-label-secondary">
            {row.original.installment?.balance?.remaining
              ? formatBillMoney(row.original.installment.balance.remaining)
              : "—"}
          </span>
        ),
        size: 140,
        minSize: 110,
      },
      {
        id: "realized",
        header: "Paid",
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {row.original.installment?.realized_at
              ? formatBillDate(row.original.installment.realized_at)
              : "Not yet"}
          </span>
        ),
        size: 130,
        minSize: 110,
        enableSorting: false,
      },
      {
        id: "amount_applied",
        header: "Applied",
        // A negative applied amount is a return — it adds to the vendor's payout
        // rather than deducting from it, so it is named instead of left as a
        // bare minus sign.
        cell: ({ row }) => {
          const isReturn = Number(row.original.amount_applied) < 0;
          return (
            <div className="flex min-w-0 flex-col leading-tight">
              <span className="font-medium tabular-nums">
                {formatBillMoney(row.original.amount_applied)}
              </span>
              {isReturn ? (
                <span className="truncate text-xs text-label-tertiary">Returned</span>
              ) : null}
            </div>
          );
        },
        size: 130,
        minSize: 100,
      },
      {
        id: "note",
        header: "Note",
        cell: ({ row }) => (
          <span className="truncate text-muted-foreground">{row.original.note ?? "—"}</span>
        ),
        size: 200,
        minSize: 120,
      },
    ],
    [],
  );

  if (editable && mode === "add") {
    return (
      <ApplyBalancePanel
        billUuid={billUuid}
        batchUuid={batchUuid}
        onApplied={() => setMode("attached")}
        onBack={() => setMode("attached")}
      />
    );
  }

  return (
    <>
      <div className="flex h-full min-h-0 flex-1 flex-col">
        <DataGridTable<BillBalanceLinkRead, unknown>
          tableId={`bill-balance-links-${billUuid}`}
          columns={columns}
          data={rows}
          getRowId={(row) => row.uuid}
          isLoading={isLoading}
          toolbarVariant="bar"
          renderToolbarAfterSettings={
            editable ? (
              <Button
                className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
                onClick={() => setMode("add")}
              >
                <Plus className="mr-1.5 size-4" />
                Apply balance
              </Button>
            ) : undefined
          }
          enableSelection={editable}
          bulkActions={
            editable
              ? (selected) => [
                  {
                    key: "remove",
                    label: "Remove",
                    icon: <Trash2 className="h-4 w-4" />,
                    onClick: () => setBulkTargets(selected),
                  },
                ]
              : undefined
          }
          renderRowActions={
            editable
              ? (link) => (
                  <RowActionButtons
                    actions={[
                      {
                        label: "Remove",
                        icon: <Trash2 className="h-4 w-4" />,
                        onSelect: () => setDeleteTarget(link),
                        destructive: true,
                      },
                    ]}
                  />
                )
              : undefined
          }
          compactLayout
          flushToolbar
          virtualized={false}
          estimatedRowHeight={40}
          enableUserColumnPinLeft={false}
        />
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        contentClassName="sm:max-w-sm"
        title="Remove balance link?"
        description="This unlinks the applied balance from this bill and releases its installment back to pending."
        confirmLabel="Remove"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={bulkTargets !== null}
        onOpenChange={(open) => !open && setBulkTargets(null)}
        contentClassName="sm:max-w-sm"
        title={
          <>
            Remove {bulkTargets?.length ?? 0} balance link
            {bulkTargets?.length === 1 ? "" : "s"}?
          </>
        }
        description="This unlinks the selected applied balances from this bill."
        confirmLabel="Remove"
        isPending={deleteMutation.isPending}
        onConfirm={handleBulkDelete}
      />
    </>
  );
}
