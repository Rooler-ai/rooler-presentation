"use client";

import { useMemo, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";

import { downloadStoredFile, logger } from "@/shared/lib";
import {
  ConfirmDialog,
  DataGridTable,
  TruncatedText,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { RowActionButtons, type ColumnDef } from "@/shared/ui/data-grid-table";

import {
  useDeleteWorkOrderPaymentMutation,
  useWorkOrderPaymentsQuery,
} from "../../../hooks/use-work-order-payments";
import { formatWoDate, formatWoMoney } from "../../../lib/formatters";
import { getPaymentTypeLabel } from "../../../model/status-config";
import type { WorkOrderPaymentRead } from "../../../model/types";

/** A blank cell, the way the app's other tables draw it. */
const BLANK = <span className="text-muted-foreground">—</span>;

const text = (value: string | null | undefined) => (value?.trim() ? value : null);

function ReceiptCell({ file }: { file: WorkOrderPaymentRead["proof_file"] }) {
  if (!file) return BLANK;
  const name = file.name?.trim() || "Receipt";
  return (
    <button
      type="button"
      className="min-w-0 truncate text-left text-primary hover:underline"
      title={`Download ${name}`}
      onClick={(event) => {
        // A row click must not also fire (the grid has none today, but stay safe).
        event.stopPropagation();
        downloadStoredFile(file.uuid).catch((error: unknown) => {
          logger.captureException(error, { source: "work-orders/payments/download-receipt" });
          showApiErrorToast(error, "Couldn't download the receipt.");
        });
      }}
    >
      {name}
    </button>
  );
}

/**
 * The Payments table (BAC-522): every payment to the shop, newest first, one
 * value per column. Edit / Delete sit on the row's right edge for whoever may
 * update the work order; Delete asks first.
 */
export function WorkOrderPaymentsTable({
  workOrderUuid,
  canUpdate,
  onEdit,
}: {
  workOrderUuid: string;
  canUpdate: boolean;
  onEdit: (payment: WorkOrderPaymentRead) => void;
}) {
  const { data: payments = [], isLoading, isError } = useWorkOrderPaymentsQuery(workOrderUuid);
  const deletePayment = useDeleteWorkOrderPaymentMutation(workOrderUuid);
  const [deleteTarget, setDeleteTarget] = useState<WorkOrderPaymentRead | null>(null);

  const columns = useMemo<ColumnDef<WorkOrderPaymentRead>[]>(
    () => [
      {
        id: "paid_on",
        accessorKey: "paid_on",
        header: () => <span>Paid on</span>,
        cell: ({ row }) => <span>{formatWoDate(row.original.paid_on)}</span>,
        size: 130,
        minSize: 110,
      },
      {
        id: "amount",
        accessorKey: "amount",
        header: () => <span>Amount</span>,
        cell: ({ row }) => (
          <span className="tabular-nums">{formatWoMoney(row.original.amount)}</span>
        ),
        size: 130,
        minSize: 100,
      },
      {
        id: "method",
        accessorKey: "method",
        header: () => <span>Method</span>,
        cell: ({ row }) =>
          row.original.method ? <span>{getPaymentTypeLabel(row.original.method)}</span> : BLANK,
        size: 130,
        minSize: 100,
      },
      {
        id: "reference",
        accessorKey: "reference",
        header: () => <span>Reference</span>,
        cell: ({ row }) => {
          const value = text(row.original.reference);
          return value ? <TruncatedText>{value}</TruncatedText> : BLANK;
        },
        size: 150,
        minSize: 110,
      },
      {
        id: "paid_to",
        header: () => <span>Paid to</span>,
        cell: ({ row }) => {
          const value = text(row.original.paid_to?.name);
          return value ? <TruncatedText>{value}</TruncatedText> : BLANK;
        },
        size: 170,
        minSize: 120,
      },
      {
        id: "receipt",
        header: () => <span>Receipt</span>,
        cell: ({ row }) => <ReceiptCell file={row.original.proof_file} />,
        size: 160,
        minSize: 110,
      },
      {
        id: "note",
        accessorKey: "note",
        header: () => <span>Note</span>,
        cell: ({ row }) => {
          const value = text(row.original.note);
          return value ? <TruncatedText>{value}</TruncatedText> : BLANK;
        },
        size: 180,
        minSize: 140,
        meta: { grow: true },
      },
      {
        id: "recorded_by",
        header: () => <span>Recorded by</span>,
        cell: ({ row }) => {
          const value = text(row.original.created_by?.name);
          return value ? <TruncatedText>{value}</TruncatedText> : BLANK;
        },
        size: 150,
        minSize: 110,
      },
    ],
    [],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deletePayment.mutateAsync(deleteTarget.uuid);
      showSuccessToast("Payment deleted.");
      setDeleteTarget(null);
    } catch (error) {
      logger.captureException(error, { source: "work-orders/payments/delete" });
      showApiErrorToast(error, "Couldn't delete the payment.");
    }
  };

  if (isError) {
    return (
      <p className="rounded-xl border border-line p-6 text-center text-sm text-muted-foreground">
        Couldn&apos;t load the payments. Try reloading the page.
      </p>
    );
  }

  return (
    <>
      <DataGridTable
        tableId="work-order-payments"
        columns={columns}
        data={payments}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        renderToolbar={() => null}
        compactLayout
        autoHeight
        virtualized={false}
        estimatedRowHeight={44}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
        emptyState="No payments recorded yet."
        renderRowActions={
          canUpdate
            ? (row: WorkOrderPaymentRead) => (
                <RowActionButtons
                  actions={[
                    {
                      label: "Edit",
                      icon: <Pencil className="size-4" />,
                      onSelect: () => onEdit(row),
                      disabled: deletePayment.isPending,
                    },
                    {
                      label: "Delete",
                      icon: <Trash2 className="size-4" />,
                      onSelect: () => setDeleteTarget(row),
                      destructive: true,
                      disabled: deletePayment.isPending,
                    },
                  ]}
                />
              )
            : undefined
        }
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this payment?"
        description={
          deleteTarget
            ? `${formatWoMoney(deleteTarget.amount)} paid on ${formatWoDate(deleteTarget.paid_on)}. The work order's paid total and payment status follow.`
            : undefined
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deletePayment.isPending}
        onConfirm={() => void handleConfirmDelete()}
      />
    </>
  );
}
