"use client";

import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import { ConfirmDialog, DateField } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  PayrollRunStatus,
  type PayrollRunStatus as PayrollRunStatusType,
} from "@/shared/api/generated/models";

import { latestPayDay } from "../lib/pay-day";
import {
  PAYROLL_RUN_NEXT_TRANSITIONS,
  PAYROLL_RUN_STATUS_CONFIG,
  isPayrollRunRetraction,
} from "../model/status-config";

const ACTION_LABEL: Record<PayrollRunStatusType, string> = {
  [PayrollRunStatus.pending]: "Mark as pending",
  [PayrollRunStatus.reviewed]: "Mark reviewed",
  [PayrollRunStatus.paid]: "Mark paid",
};

export interface PayrollRunStatusActionsProps {
  status: PayrollRunStatusType;
  /**
   * Apply the chosen status (calls POST /payroll-runs/{id}/status). "Mark paid"
   * also says the pay day — `paidOn`, `YYYY-MM-DD`, today at the latest.
   */
  onSelect: (target: PayrollRunStatusType, paidOn?: string) => void;
  /**
   * Settlements on the run that are not settled yet. While there are any,
   * "Mark paid" is refused (409), so the button is off and says why. `null`
   * while that is not known yet (the run's totals are loading or failed) —
   * the button waits rather than invite a refusal.
   */
  unsettledCount?: number | null;
  isPending?: boolean;
}

/**
 * The run's lifecycle actions, one button per allowed transition.
 *
 * Was a select whose *value* was the current status while its *options* were the
 * transitions — two different things in one control, and from `pending` it was a
 * dropdown with a single choice. Buttons say what will happen: "Mark reviewed",
 * "Mark paid". The target is still staged in a confirm dialog, since the change
 * is visible to everyone; "Mark paid" asks for the pay day there (today unless
 * changed, never a future day) — the day the Salary payout grid files the run
 * under (BAC-547 Part 6).
 */
export function PayrollRunStatusActions({
  status,
  onSelect,
  unsettledCount = 0,
  isPending,
}: PayrollRunStatusActionsProps) {
  const [pendingTarget, setPendingTarget] = useState<PayrollRunStatusType | null>(null);
  const [paidOn, setPaidOn] = useState("");
  // Today, as far as the backend will take it (east of UTC after midnight its
  // "today" is still yesterday) — the default and the latest day allowed.
  const today = latestPayDay();

  // Forward only. Walking the run back is a rarer, heavier move and lives in
  // the header's "⋮" menu, worded as a retraction — "reviewed" is the forward
  // step from pending but a step back from paid, and a button tinted like the
  // status it leads to would read as progress either way.
  const targets = PAYROLL_RUN_NEXT_TRANSITIONS[status].filter(
    (target) => !isPayrollRunRetraction(status, target),
  );
  if (!targets.length) return null;

  const choose = (target: PayrollRunStatusType) => {
    // Every "Mark paid" starts from today.
    if (target === PayrollRunStatus.paid) setPaidOn(today);
    setPendingTarget(target);
  };

  const handleConfirm = () => {
    if (!pendingTarget) return;
    if (pendingTarget === PayrollRunStatus.paid) onSelect(pendingTarget, paidOn);
    else onSelect(pendingTarget);
    setPendingTarget(null);
  };

  return (
    <>
      <div className="flex shrink-0 items-center gap-2">
        {targets.map((target) => {
          const isPaid = target === PayrollRunStatus.paid;
          const unknown = isPaid && unsettledCount === null;
          const blockedBy = isPaid ? (unsettledCount ?? 0) : 0;
          return (
            // The reason sits on a wrapper: a disabled button shows no tooltip of its own.
            <span
              key={target}
              className="inline-flex shrink-0"
              title={
                unknown
                  ? "Checking the run's statements…"
                  : blockedBy > 0
                    ? `Settle every statement first — ${blockedBy} ${blockedBy === 1 ? "is" : "are"} not settled yet.`
                    : undefined
              }
            >
              <Button
                type="button"
                variant="outline"
                // Tinted with the status it leads to, so the button reads like the
                // badge the run will wear once it's applied.
                className={cn(
                  "h-9 shrink-0 rounded-[10px]",
                  PAYROLL_RUN_STATUS_CONFIG[target].textClassName,
                )}
                disabled={isPending || unknown || blockedBy > 0}
                onClick={() => choose(target)}
              >
                {ACTION_LABEL[target]}
              </Button>
            </span>
          );
        })}
      </div>

      <Dialog
        open={pendingTarget === PayrollRunStatus.paid}
        onOpenChange={(open) => {
          if (!open && !isPending) setPendingTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Mark paid?</DialogTitle>
            <DialogDescription>
              The run is recorded as paid on the day below — its settlements show under that day in
              Salary payout. This updates the payroll run status for everyone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="payroll-run-paid-on" className="text-sm font-medium text-label">
              Paid on
            </label>
            <DateField
              id="payroll-run-paid-on"
              value={paidOn}
              onChange={setPaidOn}
              max={today}
              disabled={isPending}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingTarget(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button onClick={handleConfirm} disabled={isPending || !paidOn || paidOn > today}>
              Mark paid
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingTarget !== null && pendingTarget !== PayrollRunStatus.paid}
        onOpenChange={(open) => {
          if (!open) setPendingTarget(null);
        }}
        title={pendingTarget === null ? "" : `${ACTION_LABEL[pendingTarget]}?`}
        description="This updates the payroll run status for everyone."
        confirmLabel="Confirm"
        pendingLabel="Updating…"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={isPending}
        onConfirm={handleConfirm}
      />
    </>
  );
}
