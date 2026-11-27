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

import { useCompleteTaskMutation } from "../hooks/use-task-mutations";

export interface CompleteTaskDialogProps {
  open: boolean;
  taskUuid: string | null;
  taskTitle: string;
  onClose: () => void;
}

export function CompleteTaskDialog({
  open,
  taskUuid,
  taskTitle,
  onClose,
}: CompleteTaskDialogProps) {
  const [notes, setNotes] = useState("");
  const mutation = useCompleteTaskMutation();

  useEffect(() => {
    if (open) setNotes("");
  }, [open]);

  const handleSubmit = async () => {
    if (!taskUuid) return;
    try {
      await mutation.mutateAsync({ taskUuid, data: { notes: notes.trim() || null } });
      showSuccessToast("Task completed");
      onClose();
    } catch (e) {
      showErrorToast(getErrorMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Complete task</DialogTitle>
          <DialogDescription>{taskTitle}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="complete-notes">Notes (optional)</Label>
          <Textarea
            id="complete-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Anything worth recording about how this was completed"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={mutation.isPending}>
            {mutation.isPending ? <Spinner className="mr-2" /> : null}
            Complete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
