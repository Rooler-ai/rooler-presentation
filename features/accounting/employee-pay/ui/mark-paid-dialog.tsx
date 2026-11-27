"use client";

import { useEffect, useState } from "react";

import type { EmployeePayLine } from "@/shared/api/generated/models";
import { formatMoney, toIsoDate } from "@/shared/lib/format";
import { DateField, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Spinner } from "@/shared/ui/components/spinner";

import { useMarkEmployeePayPaidMutation } from "../hooks/use-employee-pay-mutations";
import type { EmployeePayLineRef } from "../hooks/use-employee-pay-query";
import { payMonthLabel } from "../lib/month";

/**
 * Mark a month paid: the net goes out on the day picked (one ledger entry; none
 * for a net of zero or less), the line locks and its commission stops
 * following the loads.
 */
export function MarkPaidDialog({
  open,
  onOpenChange,
  line,
  lineRef,
  wording = "mark-paid",
  onPaid,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  line: EmployeePayLine;
  lineRef: EmployeePayLineRef;
  /** The statement's page says "Settle", as a driver's settlement does; the month drawer says "Mark paid". */
  wording?: "mark-paid" | "settle";
  /** After the line is paid — the statement's page asks its accounting sync again. */
  onPaid?: () => void;
}) {
  const settle = wording === "settle";
  const markMutation = useMarkEmployeePayPaidMutation(lineRef);
  const [paidOn, setPaidOn] = useState("");
  const net = Number(line.net);

  useEffect(() => {
    if (open) setPaidOn(toIsoDate(new Date()));
  }, [open]);

  const confirm = () => {
    markMutation.mutate(paidOn, {
      onSuccess: () => {
        showSuccessToast(settle ? "Statement settled." : "Marked paid.");
        onOpenChange(false);
        onPaid?.();
      },
      onError: (error) => showApiErrorToast(error),
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && markMutation.isPending) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>
            {settle
              ? `Settle ${payMonthLabel(line.month)} for ${line.employee.full_name || "this person"}?`
              : `Mark ${payMonthLabel(line.month)} paid for ${line.employee.full_name || "this person"}?`}
          </DialogTitle>
          <DialogDescription>
            {net > 0
              ? `${formatMoney(line.net)} is recorded as paid on the day below. The line locks and its commission is fixed at today's figure; ${settle ? "recall" : "unmark"} it to correct anything.`
              : `The net is ${formatMoney(line.net)}, so nothing is recorded as paid — the line just locks. ${settle ? "Recall" : "Unmark"} it to correct anything.`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="employee-pay-paid-on" className="text-sm font-medium text-label">
            Paid on
          </label>
          <DateField
            id="employee-pay-paid-on"
            value={paidOn}
            onChange={setPaidOn}
            disabled={markMutation.isPending}
          />
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={markMutation.isPending}
          >
            Cancel
          </Button>
          <Button onClick={confirm} disabled={markMutation.isPending || !paidOn}>
            {markMutation.isPending ? <Spinner className="me-2 size-4" aria-hidden /> : null}
            {settle ? "Settle" : "Mark paid"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
