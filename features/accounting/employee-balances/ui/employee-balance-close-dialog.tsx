"use client";

import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { useCloseEmployeeBalanceMutation } from "../hooks/use-employee-balance-mutations";

export interface EmployeeBalanceCloseDialogProps {
  balanceUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Confirm closing a balance. Unlike a driver balance there are no closing
 * notes: the endpoint closes through the balance's own `status`, and its
 * `notes` are the balance's notes.
 */
export function EmployeeBalanceCloseDialog({
  balanceUuid,
  open,
  onOpenChange,
}: EmployeeBalanceCloseDialogProps) {
  const closeMutation = useCloseEmployeeBalanceMutation();

  const handleClose = () => {
    closeMutation.mutate(balanceUuid, {
      onSuccess: () => {
        showSuccessToast("Employee balance closed.");
        onOpenChange(false);
      },
      onError: (error) => showApiErrorToast(error, "Could not close the balance."),
    });
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Close employee balance"
      description="A closed balance stops taking installments from the employee's pay, and closing writes off what is left."
      confirmLabel="Close balance"
      pendingLabel="Closing…"
      variant="default"
      contentClassName="sm:max-w-md"
      isPending={closeMutation.isPending}
      onConfirm={handleClose}
    />
  );
}
