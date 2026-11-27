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
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";

import { useApproveTaskDocumentMutation } from "../hooks/use-task-mutations";

export interface ApproveDocumentDialogProps {
  open: boolean;
  taskUuid: string | null;
  taskTitle: string;
  onClose: () => void;
}

export function ApproveDocumentDialog({
  open,
  taskUuid,
  taskTitle,
  onClose,
}: ApproveDocumentDialogProps) {
  const [notes, setNotes] = useState("");
  const mutation = useApproveTaskDocumentMutation();

  useEffect(() => {
    if (open) setNotes("");
  }, [open]);

  const submit = async (approved: boolean) => {
    if (!taskUuid) return;
    try {
      await mutation.mutateAsync({
        taskUuid,
        data: { approved, notes: notes.trim() || null },
      });
      showSuccessToast(approved ? "Document approved" : "Document rejected");
      onClose();
    } catch (e) {
      showErrorToast(getErrorMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Review document</DialogTitle>
          <DialogDescription>{taskTitle}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="approve-notes">Notes (optional)</Label>
          <Textarea
            id="approve-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Reviewer comments"
          />
        </div>
        <DialogFooter className="sm:justify-between">
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => void submit(false)}
              disabled={mutation.isPending}
              className="border-destructive/40 text-destructive hover:bg-destructive/10"
            >
              Reject
            </Button>
            <Button onClick={() => void submit(true)} disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner className="mr-2" /> : null}
              Approve
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
