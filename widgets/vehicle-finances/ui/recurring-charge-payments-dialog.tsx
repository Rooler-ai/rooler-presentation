"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { useRecurringChargePaymentsQuery } from "@/features/accounting/recurring-charges";
import { getErrorMessage } from "@/shared/lib/errors";
import { formatDate, formatMoney } from "@/shared/lib/format";
import { ConfirmDialog, DataGridTable, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import type { VehicleFinancePaymentRead } from "@/shared/api/generated/models";
import { VehicleFinancePaymentStatus } from "@/shared/api/generated/models";

import {
  usePayRecurringChargePaymentMutation,
  useUnpayRecurringChargePaymentMutation,
} from "../hooks/use-recurring-charge-payment-mutations";
import { FinancePaymentStatusBadge } from "./finance-payment-status-badge";
import { PayPaymentForm } from "./pay-payment-dialog";

const columns = (
  onPay: (payment: VehicleFinancePaymentRead) => void,
  onUnpay: (payment: VehicleFinancePaymentRead) => void,
): ColumnDef<VehicleFinancePaymentRead>[] => [
  {
    id: "payment_number",
    header: "Payment #",
    accessorKey: "payment_number",
    cell: ({ row }) => <span className="text-sm font-medium">{row.original.payment_number}</span>,
    size: 100,
    minSize: 90,
  },
  {
    id: "due_date",
    header: "Due date",
    accessorKey: "due_date",
    cell: ({ row }) => <span className="text-sm">{formatDate(row.original.due_date)}</span>,
    size: 120,
    minSize: 100,
  },
  {
    id: "paid_on",
    header: "Paid on",
    accessorKey: "paid_on",
    cell: ({ row }) => (
      <span className="text-sm text-label-secondary">
        {row.original.paid_on ? formatDate(row.original.paid_on) : "—"}
      </span>
    ),
    size: 120,
    minSize: 100,
  },
  {
    id: "amount",
    header: "Amount",
    accessorKey: "amount",
    cell: ({ row }) => (
      <span className="text-sm font-medium tabular-nums">{formatMoney(row.original.amount)}</span>
    ),
    size: 120,
    minSize: 100,
  },
  {
    id: "status",
    header: "Status",
    accessorKey: "status",
    cell: ({ row }) => (
      <FinancePaymentStatusBadge status={row.original.status} overdue={row.original.is_overdue} />
    ),
    size: 120,
    minSize: 100,
  },
  {
    id: "actions",
    header: "",
    cell: ({ row }) => {
      if (row.original.status === VehicleFinancePaymentStatus.pending) {
        return (
          <Button type="button" size="sm" variant="outline" onClick={() => onPay(row.original)}>
            Pay
          </Button>
        );
      }
      if (row.original.status === VehicleFinancePaymentStatus.paid) {
        return (
          <Button type="button" size="sm" variant="outline" onClick={() => onUnpay(row.original)}>
            Unpay
          </Button>
        );
      }
      return null;
    },
    size: 90,
    minSize: 80,
    enableSorting: false,
  },
];

export interface RecurringChargePaymentsDialogProps {
  recUuid: string;
  /** The charge's financial-type name, for the dialog title. */
  chargeLabel: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Scheduled company payments one vehicle-targeted recurring charge has
 * produced (`GET /ap/recurring-charges/{uuid}/payments`) — pending and
 * history in one flat list, since a charge's own payment count is small
 * enough that splitting it into two sections (as the vehicle's overall
 * finance schedule does) would be more chrome than the data needs.
 *
 * Paying swaps the dialog's own content to `PayPaymentForm` rather than
 * opening a second `Dialog` on top — this codebase has no nested-dialog
 * precedent, and swapping avoids relying on one.
 */
export function RecurringChargePaymentsDialog({
  recUuid,
  chargeLabel,
  open,
  onOpenChange,
}: RecurringChargePaymentsDialogProps) {
  const { data: payments, isLoading } = useRecurringChargePaymentsQuery(recUuid, open);
  const [payTarget, setPayTarget] = useState<VehicleFinancePaymentRead | null>(null);
  const [unpayTarget, setUnpayTarget] = useState<VehicleFinancePaymentRead | null>(null);

  const payMutation = usePayRecurringChargePaymentMutation(recUuid);
  const unpayMutation = useUnpayRecurringChargePaymentMutation(recUuid);

  // Ascending by payment number — the next-due row (what the operator opened
  // this dialog to act on) belongs first, not buried under future pending
  // rows the way a newest-first sort would put it.
  const rows = useMemo(
    () => [...(payments ?? [])].sort((a, b) => a.payment_number - b.payment_number),
    [payments],
  );

  const tableColumns = useMemo(() => columns(setPayTarget, setUnpayTarget), []);

  const handleUnpay = async () => {
    if (!unpayTarget) return;
    try {
      await unpayMutation.mutateAsync(unpayTarget.uuid);
      showSuccessToast("Payment reverted to pending.");
      setUnpayTarget(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setPayTarget(null);
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[85vh] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        {payTarget ? (
          <>
            <div className="border-b border-line px-6 py-4">
              <DialogHeader>
                <DialogTitle>Mark payment #{payTarget.payment_number} paid</DialogTitle>
                <DialogDescription>
                  Scheduled {formatMoney(payTarget.amount)}, due {payTarget.due_date}.
                </DialogDescription>
              </DialogHeader>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-4">
              <PayPaymentForm
                payment={payTarget}
                onCancel={() => setPayTarget(null)}
                onPay={payMutation.mutateAsync}
                onPaid={() => setPayTarget(null)}
                isPending={payMutation.isPending}
              />
            </div>
          </>
        ) : (
          <>
            <div className="border-b border-line px-6 py-4">
              <DialogHeader>
                <DialogTitle>Payments — {chargeLabel}</DialogTitle>
              </DialogHeader>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-4">
              <DataGridTable
                autoHeight
                tableId="recurring-charge-payments"
                columns={tableColumns}
                data={rows}
                getRowId={(row) => row.uuid}
                isLoading={isLoading}
                emptyState="No payments scheduled yet."
                compactLayout
                renderToolbar={() => null}
              />
            </div>
          </>
        )}
      </DialogContent>

      <ConfirmDialog
        open={Boolean(unpayTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setUnpayTarget(null);
        }}
        title={`Unpay payment #${unpayTarget?.payment_number ?? ""}?`}
        description="Removes its ledger entry and returns the row to pending. The lender's own records are unaffected."
        confirmLabel="Unpay"
        pendingLabel="Unpaying…"
        isPending={unpayMutation.isPending}
        onConfirm={() => void handleUnpay()}
      />
    </Dialog>
  );
}
