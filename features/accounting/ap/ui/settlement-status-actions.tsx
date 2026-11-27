"use client";

import { useState } from "react";
import { Loader2, Undo2 } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { ConfirmDialog } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DriverPayrollLineStatus,
  type DriverPayrollLineStatus as SettlementStatus,
} from "@/shared/api/generated/models";

import {
  DRIVER_PAYROLL_LINE_NEXT_TRANSITIONS,
  DRIVER_PAYROLL_LINE_RECALLABLE,
  DRIVER_PAYROLL_LINE_STATUS_CONFIG,
} from "../model/status-config";

const ACTION_LABEL: Record<SettlementStatus, string> = {
  [DriverPayrollLineStatus.unsettled]: "Reopen",
  [DriverPayrollLineStatus.settled]: "Settle",
};

const ACTION_DESCRIPTION: Partial<Record<SettlementStatus, string>> = {
  [DriverPayrollLineStatus.settled]:
    "Confirms disbursement — marks the driver as paid for this settlement.",
};

export interface SettlementStatusActionsProps {
  status: SettlementStatus;
  /** Transition via POST /driver-payroll-lines/{id}/status. */
  onTransition: (target: SettlementStatus) => void;
  /** Recall a settled line back to unsettled (dedicated endpoint). */
  onRecall: () => void;
  /**
   * The settlement is frozen — every write beneath it answers 409, so no
   * forward transition is offered until the freeze is cleared.
   */
  locked?: boolean;
  isPending?: boolean;
}

/**
 * The settlement's lifecycle actions as buttons.
 *
 * Was a select whose value was the current status while its options were the
 * transitions — and from `settled` there are no forward transitions at all, so
 * it was a dropdown offering only Recall. Now: an unsettled line gets **Settle**,
 * a settled line gets **Recall** (the header badge carries the state instead).
 * Both stage in a confirm dialog — settling is a disbursement.
 *
 * Once frozen, the only action left here is **Recall** where the figures need
 * to change (it also reverses the balances the settlement realized); Unlock for
 * a hand-set lock lives in the header's "⋮" menu (`SettlementMoreMenu`).
 */
export function SettlementStatusActions({
  status,
  onTransition,
  onRecall,
  locked = false,
  isPending,
}: SettlementStatusActionsProps) {
  const [pendingTarget, setPendingTarget] = useState<SettlementStatus | null>(null);
  const [recallOpen, setRecallOpen] = useState(false);

  // A frozen settlement refuses its own status change too, so offering Settle
  // would only produce a 409.
  const targets = locked ? [] : DRIVER_PAYROLL_LINE_NEXT_TRANSITIONS[status];
  const canRecall = DRIVER_PAYROLL_LINE_RECALLABLE.includes(status);

  const handleConfirm = () => {
    if (!pendingTarget) return;
    onTransition(pendingTarget);
    setPendingTarget(null);
  };

  return (
    <>
      {targets.map((target) => (
        <Button
          key={target}
          type="button"
          variant="outline"
          size="sm"
          // Tinted with the status it leads to, so the button reads like the
          // badge the settlement will wear once it's applied.
          className={cn(
            "h-9 shrink-0 rounded-[10px]",
            DRIVER_PAYROLL_LINE_STATUS_CONFIG[target].textClassName,
          )}
          disabled={isPending}
          onClick={() => setPendingTarget(target)}
        >
          {isPending ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
          {ACTION_LABEL[target]}
        </Button>
      ))}

      {canRecall ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 shrink-0 rounded-[10px]"
          disabled={isPending}
          onClick={() => setRecallOpen(true)}
        >
          {isPending ? (
            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
          ) : (
            <Undo2 className="mr-1.5 size-3.5" />
          )}
          Recall
        </Button>
      ) : null}

      <ConfirmDialog
        open={pendingTarget !== null}
        onOpenChange={(open) => {
          if (!open) setPendingTarget(null);
        }}
        title={pendingTarget === null ? "" : `${ACTION_LABEL[pendingTarget]} this settlement?`}
        description={
          (pendingTarget && ACTION_DESCRIPTION[pendingTarget]) ??
          "This updates the settlement status."
        }
        confirmLabel="Confirm"
        pendingLabel="Updating…"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={isPending}
        onConfirm={handleConfirm}
      />

      <ConfirmDialog
        open={recallOpen}
        onOpenChange={setRecallOpen}
        title="Recall this settlement?"
        description="Sends it back to unsettled so its lines can be edited again, releases the lock, and reverses the loan / escrow paydown it applied."
        confirmLabel="Recall"
        pendingLabel="Recalling…"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={isPending}
        onConfirm={() => {
          onRecall();
          setRecallOpen(false);
        }}
      />
    </>
  );
}
