"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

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
import { Textarea } from "@/shared/ui/components/textarea";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import type { BalanceRead, BalanceReturn } from "@/shared/api/generated/models";

import { useReturnDriverBalanceMutation } from "../hooks/use-driver-balance-mutations";
import { formatApMoney } from "../lib/formatters";
import type { BalanceOwnerKind } from "../model/driver-balance";

export interface ReturnBalanceDialogProps {
  balance: BalanceRead;
  ownerKind: BalanceOwnerKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const AMOUNT_PATTERN = /^\d{1,12}(\.\d{1,2})?$/;

/**
 * Hand back money the company is holding — an escrow at termination, or a loan
 * paid past zero.
 *
 * Nothing is paid out here. It moves the account's finish line back toward zero,
 * and the ordinary sweep raises the earning on the next run; the money actually
 * moves when that payroll line settles, and reverses if it is recalled.
 */
export function ReturnBalanceDialog({
  balance,
  ownerKind,
  open,
  onOpenChange,
}: ReturnBalanceDialogProps) {
  const returnMutation = useReturnDriverBalanceMutation();
  const [amount, setAmount] = useState("");
  const [installments, setInstallments] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  // The dialog stays mounted while closed — clear it so a half-typed amount
  // doesn't reappear next time.
  useEffect(() => {
    if (!open) {
      setAmount("");
      setInstallments("");
      setNotes("");
      setError(null);
    }
  }, [open]);

  const held = balance.remaining_amount;
  const isPending = returnMutation.isPending;

  const submit = () => {
    const trimmedAmount = amount.trim();
    const trimmedInstallments = installments.trim();
    if (trimmedAmount && !AMOUNT_PATTERN.test(trimmedAmount)) {
      setError("Enter a positive amount, or leave it blank to return everything.");
      return;
    }
    if (trimmedInstallments && !/^\d+$/.test(trimmedInstallments)) {
      setError("Runs must be a whole number.");
      return;
    }
    setError(null);

    const data: BalanceReturn = {};
    if (trimmedAmount) data.amount = trimmedAmount;
    if (trimmedInstallments) data.total_installments = Number(trimmedInstallments);
    if (notes.trim()) data.notes = notes.trim();

    returnMutation.mutate(
      { balanceUuid: balance.uuid, data },
      {
        onSuccess: () => {
          showSuccessToast(`Scheduled a return to the ${ownerKind}.`);
          onOpenChange(false);
        },
        onError: (mutationError) => showErrorToast(getErrorMessage(mutationError)),
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && isPending) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Return this money?</DialogTitle>
          <DialogDescription>
            The company holds {formatApMoney(held)} of theirs. This schedules it back as an earning
            — the money moves when the payroll line settles, and reverses if that run is recalled.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="grid gap-2">
            <Label htmlFor="return-amount">Amount</Label>
            <Input
              id="return-amount"
              value={amount}
              inputMode="decimal"
              disabled={isPending}
              placeholder={`Everything — ${formatApMoney(held)}`}
              onChange={(event) => setAmount(event.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="return-installments">Over how many runs</Label>
            <Input
              id="return-installments"
              value={installments}
              inputMode="numeric"
              disabled={isPending}
              placeholder="All at once on the next run"
              onChange={(event) => setInstallments(event.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="return-notes">Notes</Label>
            <Textarea
              id="return-notes"
              value={notes}
              rows={2}
              disabled={isPending}
              placeholder="Optional"
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="button" disabled={isPending} onClick={submit}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" /> Scheduling…
              </>
            ) : (
              "Schedule return"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
