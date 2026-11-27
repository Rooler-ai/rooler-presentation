"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/components/alert-dialog";
import { Label } from "@/shared/ui/components/label";
import { Textarea } from "@/shared/ui/components/textarea";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";

import { useDeclineEdiTenderMutation } from "../../hooks/use-edi-tender-mutations";

export interface TenderDeclineDialogProps {
  tenderUuid: string;
  onClose: () => void;
}

/** No Load is created or touched — queues the 990 'D'. */
export function TenderDeclineDialog({ tenderUuid, onClose }: TenderDeclineDialogProps) {
  const [reason, setReason] = useState("");
  const mutation = useDeclineEdiTenderMutation();

  const submit = async () => {
    try {
      await mutation.mutateAsync({
        uuid: tenderUuid,
        data: { reason: reason.trim() || undefined },
      });
      showSuccessToast("Tender declined");
      onClose();
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <AlertDialog open onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Decline this tender?</AlertDialogTitle>
          <AlertDialogDescription>
            No load is created. The partner receives a 990 decline response.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2">
          <Label htmlFor="decline-reason">Reason (optional)</Label>
          <Textarea
            id="decline-reason"
            rows={3}
            placeholder="No capacity in region"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={() => void submit()} disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
            Decline
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
