"use client";

import { ConfirmDialog } from "@/shared/ui";

export interface LockSettlementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** POST /lock. The caller closes the dialog. */
  onConfirm: () => void;
  isPending?: boolean;
}

/**
 * Confirms a hand lock. Shared by the statement page's "⋮" menu and the
 * statements table's row action, so both say the same thing.
 */
export function LockSettlementDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending = false,
}: LockSettlementDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Lock this settlement?"
      description="Freezes its figures without settling it — every edit beneath it is refused until it is unlocked. The status stays as it is."
      confirmLabel="Lock"
      pendingLabel="Locking…"
      variant="default"
      contentClassName="sm:max-w-sm"
      isPending={isPending}
      onConfirm={onConfirm}
    />
  );
}
