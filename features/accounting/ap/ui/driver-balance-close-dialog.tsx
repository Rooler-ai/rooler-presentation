"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Button } from "@/shared/ui/components/button";
import { Label } from "@/shared/ui/components/label";
import { Textarea } from "@/shared/ui/components/textarea";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";

import { useCloseDriverBalanceMutation } from "../hooks/use-driver-balance-mutations";

export interface DriverBalanceCloseDialogProps {
  balanceUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DriverBalanceCloseDialog({
  balanceUuid,
  open,
  onOpenChange,
}: DriverBalanceCloseDialogProps) {
  const [notes, setNotes] = useState("");
  const closeMutation = useCloseDriverBalanceMutation();

  const handleClose = async () => {
    try {
      await closeMutation.mutateAsync({ balanceUuid, notes });
      showSuccessToast("Driver balance closed.");
      setNotes("");
      onOpenChange(false);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Close driver balance</DialogTitle>
          <DialogDescription>
            A closed balance stops accruing payroll deductions. For an escrow balance, closing
            refunds the accumulated amount to the driver.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2">
          <Label htmlFor="close-notes">Notes</Label>
          <Textarea
            id="close-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Optional notes about closing this balance…"
          />
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={closeMutation.isPending}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleClose} disabled={closeMutation.isPending}>
            {closeMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Close balance
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
