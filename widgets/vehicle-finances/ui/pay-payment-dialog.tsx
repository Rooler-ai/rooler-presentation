"use client";

import { useId, useState } from "react";
import { Loader2 } from "lucide-react";

import { getErrorMessage } from "@/shared/lib/errors";
import { formatMoney, toIsoDate } from "@/shared/lib/format";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";
import { DateField } from "@/shared/ui/date-field";
import type {
  VehicleFinancePaymentPay,
  VehicleFinancePaymentRead,
} from "@/shared/api/generated/models";

export interface PayPaymentFormProps {
  payment: VehicleFinancePaymentRead;
  onCancel: () => void;
  /**
   * `POST /vehicle-finance-payments/{uuid}/pay` is keyed by the payment
   * alone, not by whatever produced it — an ownership-finance schedule and a
   * vehicle-targeted recurring charge both pay through the same endpoint, so
   * the caller supplies the mutation (and therefore which cache it
   * invalidates) instead of this form owning one.
   */
  onPay: (params: { paymentUuid: string; data: VehicleFinancePaymentPay }) => Promise<unknown>;
  onPaid: () => void;
  isPending: boolean;
}

/**
 * Marking a payment paid posts a company expense — so this is a form with an
 * explicit `post_expense` choice, never a bare one-click button. Off is the
 * right call for backfilling a payment made before the vehicle reached this
 * system: the payment belongs in the schedule, not in this year's P&L.
 *
 * No `Dialog` of its own — `PayPaymentDialog` wraps it for a standalone
 * "Pay" action; `RecurringChargePaymentsDialog` swaps it in as a view inside
 * its own already-open dialog instead of stacking a second one.
 */
export function PayPaymentForm({
  payment,
  onCancel,
  onPay,
  onPaid,
  isPending,
}: PayPaymentFormProps) {
  const [paidOn, setPaidOn] = useState(() => toIsoDate(new Date()));
  const [amount, setAmount] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [postExpense, setPostExpense] = useState(true);
  const postExpenseId = useId();

  const handlePay = async () => {
    try {
      await onPay({
        paymentUuid: payment.uuid,
        data: {
          paid_on: paidOn || undefined,
          amount: amount.trim() || undefined,
          reference_number: referenceNumber.trim() || undefined,
          notes: notes.trim() || undefined,
          post_expense: postExpense,
        },
      });
      showSuccessToast(
        postExpense ? "Payment marked paid." : "Payment recorded — no expense posted.",
      );
      onPaid();
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-2">
            <Label>Paid on</Label>
            <DateField value={paidOn} onChange={setPaidOn} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="pay-amount">Amount</Label>
            <Input
              id="pay-amount"
              inputMode="decimal"
              placeholder={formatMoney(payment.amount)}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="pay-reference">Reference number</Label>
          <Input
            id="pay-reference"
            value={referenceNumber}
            onChange={(e) => setReferenceNumber(e.target.value)}
            placeholder="Optional"
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="pay-notes">Notes</Label>
          <Textarea
            id="pay-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Optional"
          />
        </div>

        <div className="flex items-start justify-between gap-3 rounded-lg border border-line p-3">
          <div className="flex flex-col gap-0.5">
            <Label htmlFor={postExpenseId}>Post company expense</Label>
            <p className="text-xs text-label-tertiary">
              Off records the payment as history without booking it to this year&apos;s costs — for
              a vehicle financed before it reached the system.
            </p>
          </div>
          <Switch id={postExpenseId} checked={postExpense} onCheckedChange={setPostExpense} />
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
        <Button type="button" onClick={() => void handlePay()} disabled={isPending}>
          {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Mark paid
        </Button>
      </DialogFooter>
    </>
  );
}

export interface PayPaymentDialogProps {
  payment: VehicleFinancePaymentRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPay: (params: { paymentUuid: string; data: VehicleFinancePaymentPay }) => Promise<unknown>;
  isPending: boolean;
}

export function PayPaymentDialog({
  payment,
  open,
  onOpenChange,
  onPay,
  isPending,
}: PayPaymentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mark payment #{payment.payment_number} paid</DialogTitle>
          <DialogDescription>
            Scheduled {formatMoney(payment.amount)}, due {payment.due_date}.
          </DialogDescription>
        </DialogHeader>

        <PayPaymentForm
          payment={payment}
          onCancel={() => onOpenChange(false)}
          onPay={onPay}
          onPaid={() => onOpenChange(false)}
          isPending={isPending}
        />
      </DialogContent>
    </Dialog>
  );
}
