"use client";

import type { FuelTransactionRead } from "@/shared/api/generated/models";

import { useAssignFuelTransactionMutation } from "../hooks/use-fuel-transaction-mutations";
import { formatDate, formatMoney } from "../lib/formatters";
import { FileTransactionDialog } from "./file-transaction-dialog";

export interface AssignFuelTransactionDialogProps {
  /** The staged purchase — kept through the close animation by the host. */
  transaction: FuelTransactionRead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Assign a company-less purchase (`POST /fuel/transactions/{uuid}/assign`). */
export function AssignFuelTransactionDialog({
  transaction,
  open,
  onOpenChange,
}: AssignFuelTransactionDialogProps) {
  const assignMutation = useAssignFuelTransactionMutation();
  const last4 = transaction
    ? transaction.card?.last4?.trim() || transaction.card_number.slice(-4)
    : "";

  return (
    <FileTransactionDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Assign purchase"
      noun="purchase"
      description={
        transaction
          ? `The ${formatMoney(transaction.net_amount, transaction.currency)} purchase on card •••• ${last4} (${formatDate(
              transaction.transaction_at ?? transaction.post_date,
            )}) resolved to no company. File it so it can be charged.`
          : "File this purchase under a company so it can be charged."
      }
      isPending={assignMutation.isPending}
      onAssign={(data) => {
        if (!transaction) return Promise.reject(new Error("No purchase selected"));
        return assignMutation.mutateAsync({ txnUuid: transaction.uuid, data });
      }}
    />
  );
}
