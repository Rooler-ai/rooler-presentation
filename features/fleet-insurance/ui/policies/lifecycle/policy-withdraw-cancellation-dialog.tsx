"use client";

import type { PolicyRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { useWithdrawCancellationMutation } from "../../../hooks/use-policy-lifecycle";

export interface PolicyWithdrawCancellationDialogProps {
  policy: PolicyRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** The insurer reinstated the policy: the notice goes and the policy is active again. */
export function PolicyWithdrawCancellationDialog({
  policy,
  open,
  onOpenChange,
}: PolicyWithdrawCancellationDialogProps) {
  const withdraw = useWithdrawCancellationMutation();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Withdraw the notice of cancellation?"
      description={`Do this when the insurer has reinstated the policy. The notice for ${formatDate(policy.cancellation_effective_on)}, its reason and file are removed from the policy, and the policy is active again.`}
      confirmLabel="Withdraw notice"
      pendingLabel="Withdrawing…"
      isPending={withdraw.isPending}
      onConfirm={() =>
        withdraw.mutate(policy.uuid, {
          onSuccess: () => {
            showSuccessToast("Notice withdrawn");
            onOpenChange(false);
          },
          onError: (error) => showApiErrorToast(error, "Couldn't withdraw the notice."),
        })
      }
    />
  );
}
