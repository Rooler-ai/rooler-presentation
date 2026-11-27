"use client";

import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { formatDate } from "@/shared/lib/format";

import { useCancelSubscriptionMutation } from "../hooks/use-billing-mutations";

export interface CancelSubscriptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPeriodEnd?: string | null;
}

export const CancelSubscriptionDialog = ({
  open,
  onOpenChange,
  currentPeriodEnd,
}: CancelSubscriptionDialogProps) => {
  const cancelMutation = useCancelSubscriptionMutation();

  const handleConfirm = () => {
    // Always cancel at period end — the safe default that keeps service until
    // the company has already paid for. Immediate cancellation isn't exposed here.
    cancelMutation.mutate(
      { at_period_end: true },
      {
        onSuccess: () => {
          showSuccessToast("Subscription will cancel at the end of the current billing period.");
          onOpenChange(false);
        },
        onError: (error: unknown) => showApiErrorToast(error, "Could not cancel the subscription."),
      },
    );
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Cancel subscription?"
      description={
        currentPeriodEnd
          ? `Service stays active until the current period ends on ${formatDate(currentPeriodEnd)}. No further charges after that.`
          : "Service stays active until the end of the current billing period. No further charges after that."
      }
      confirmLabel="Cancel subscription"
      pendingLabel="Canceling…"
      cancelLabel="Keep subscription"
      isPending={cancelMutation.isPending}
      onConfirm={handleConfirm}
    />
  );
};
