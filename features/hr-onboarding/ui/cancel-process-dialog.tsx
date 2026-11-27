"use client";

import { useEffect, useState } from "react";

import { Button } from "@/shared/ui/components/button";
import { Textarea } from "@/shared/ui/components/textarea";
import { Label } from "@/shared/ui/components/label";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { useCancelProcessMutation } from "../hooks/use-process-mutations";

export interface CancelProcessDialogProps {
  open: boolean;
  processUuid: string | null;
  hireName: string;
  onClose: () => void;
}

export function CancelProcessDialog({
  open,
  processUuid,
  hireName,
  onClose,
}: CancelProcessDialogProps) {
  const [reason, setReason] = useState("");
  const mutation = useCancelProcessMutation();

  useEffect(() => {
    if (open) setReason("");
  }, [open]);

  const handleSubmit = async () => {
    if (!processUuid) return;
    try {
      await mutation.mutateAsync({
        uuid: processUuid,
        // Optional here, required for an offboarding: the two requests differ
        // (`OnboardingCancel.reason?` / `OffboardingCancel.reason`), on purpose.
        data: { reason: reason.trim() || null },
      });
      showSuccessToast("Onboarding cancelled");
      onClose();
    } catch (error) {
      showApiErrorToast(error, "Could not cancel the onboarding.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel onboarding?</DialogTitle>
          <DialogDescription>
            {hireName ? <>This cancels {hireName}&apos;s onboarding. </> : null}
            In-progress and pending tasks are stopped; the process is closed as cancelled.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="cancel-reason">Reason (optional)</Label>
          <Textarea
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder="Why is this onboarding being cancelled?"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Keep open
          </Button>
          <Button variant="destructive" onClick={handleSubmit} disabled={mutation.isPending}>
            {mutation.isPending ? <Spinner className="mr-2" /> : null}
            Cancel onboarding
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
