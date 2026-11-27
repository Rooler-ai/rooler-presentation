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

import { useBlockTaskMutation } from "../hooks/use-task-mutations";

export interface BlockTaskDialogProps {
  open: boolean;
  taskUuid: string | null;
  taskTitle: string;
  onClose: () => void;
}

export function BlockTaskDialog({ open, taskUuid, taskTitle, onClose }: BlockTaskDialogProps) {
  const [reason, setReason] = useState("");
  const mutation = useBlockTaskMutation();

  useEffect(() => {
    if (open) setReason("");
  }, [open]);

  const canSubmit = reason.trim().length > 0 && !mutation.isPending;

  const handleSubmit = async () => {
    if (!taskUuid || !canSubmit) return;
    try {
      await mutation.mutateAsync({ taskUuid, data: { reason: reason.trim() } });
      showSuccessToast("Task blocked");
      onClose();
    } catch (e) {
      showErrorToast(getErrorMessage(e));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Block task</DialogTitle>
          <DialogDescription>{taskTitle}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="block-reason">
            Reason <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="block-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder="What's preventing this task from being done?"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {mutation.isPending ? <Spinner className="mr-2" /> : null}
            Block
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
