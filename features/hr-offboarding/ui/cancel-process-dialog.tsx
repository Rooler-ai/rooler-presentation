"use client";

import { useEffect, useState } from "react";

import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Label } from "@/shared/ui/components/label";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";

import { useCancelProcessMutation } from "../hooks/use-process-mutations";

export interface CancelProcessDialogProps {
  open: boolean;
  processUuid: string | null;
  onClose: () => void;
}

/** Only offered while the driver still works: the contract never ended, so nothing is undone. */
export function CancelProcessDialog({ open, processUuid, onClose }: CancelProcessDialogProps) {
  const [reason, setReason] = useState("");
  const mutation = useCancelProcessMutation();

  useEffect(() => {
    if (open) setReason("");
  }, [open]);

  const canSubmit = reason.trim().length > 0 && !mutation.isPending;

  const handleSubmit = async () => {
    if (!processUuid || !canSubmit) return;
    try {
      await mutation.mutateAsync({ uuid: processUuid, data: { reason: reason.trim() } });
      showSuccessToast("Offboarding cancelled");
      onClose();
    } catch (error) {
      showApiErrorToast(error, "Could not cancel the offboarding.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel offboarding</DialogTitle>
          <DialogDescription>
            The driver keeps working and the contract stays as it is.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="cancel-offboarding-reason">
            Why is it cancelled? <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="cancel-offboarding-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Keep offboarding
          </Button>
          <Button variant="destructive" onClick={handleSubmit} disabled={!canSubmit}>
            {mutation.isPending ? <Spinner className="mr-2" /> : null}
            Cancel offboarding
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
