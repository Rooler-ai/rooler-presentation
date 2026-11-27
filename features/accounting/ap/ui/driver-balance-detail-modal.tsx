"use client";

import { Dialog, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";

import { DriverBalanceDetailView } from "./driver-balance-detail-view";

export interface DriverBalanceDetailModalProps {
  /** The balance to show; `null` keeps the dialog closed. */
  balanceUuid: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The driver-balance record in a centred dialog rather than a side sheet — a
 * balance is a record you inspect, not a panel you work alongside the list.
 * Reused by the balances-by-driver view and the driver detail page's Accounting
 * tab, so a row opens the same detail everywhere.
 */
export function DriverBalanceDetailModal({
  balanceUuid,
  open,
  onOpenChange,
}: DriverBalanceDetailModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-[24px] border-line p-0 sm:max-w-[880px]"
      >
        <DialogTitle className="sr-only">Driver balance details</DialogTitle>
        {balanceUuid ? (
          <div className="max-h-[85vh] overflow-y-auto p-5">
            <DriverBalanceDetailView
              balanceUuid={balanceUuid}
              embedded
              onBack={() => onOpenChange(false)}
              onDeleted={() => onOpenChange(false)}
            />
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
