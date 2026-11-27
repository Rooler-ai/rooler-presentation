"use client";

import { useState } from "react";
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
import { formatMoney } from "@/shared/lib/format";

import { useCounterEdiTenderMutation } from "../../hooks/use-edi-tender-mutations";

export interface TenderCounterDialogProps {
  tenderUuid: string;
  /**
   * The rate the partner offered on the 204 (BAC-374), shown as context. NOT
   * seeded into the input the way Accept seeds its own: a counter that equals
   * the offer is not a counter, so the number the dispatcher types has to be
   * their own — they just should not have to negotiate against a figure they
   * cannot see.
   */
  offeredRate?: number | null;
  onClose: () => void;
}

/** Tender stays live afterward — the partner may answer with a fresh 204. */
export function TenderCounterDialog({
  tenderUuid,
  offeredRate,
  onClose,
}: TenderCounterDialogProps) {
  const [counterRate, setCounterRate] = useState("");
  const [notes, setNotes] = useState("");
  const mutation = useCounterEdiTenderMutation();

  const submit = async () => {
    try {
      await mutation.mutateAsync({
        uuid: tenderUuid,
        data: {
          counter_rate: counterRate.trim() ? Number(counterRate) : undefined,
          notes: notes.trim() || undefined,
        },
      });
      showSuccessToast("Counter offer sent");
      onClose();
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Counter this tender</DialogTitle>
          <DialogDescription>
            Sends a 990 counter-offer. The tender stays open for the partner to answer.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="counter-rate">Counter rate</Label>
            <Input
              id="counter-rate"
              type="number"
              min={0}
              step="0.01"
              value={counterRate}
              onChange={(e) => setCounterRate(e.target.value)}
            />
            {offeredRate != null ? (
              <p className="text-sm text-label-tertiary">
                Partner offered {formatMoney(offeredRate)}
              </p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="counter-notes">Notes</Label>
            <Textarea
              id="counter-notes"
              rows={3}
              placeholder="Optional"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
            Send counter
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
