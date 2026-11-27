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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";

import { useMoveProcessStageMutation } from "../hooks/use-process-mutations";
import type { OffboardingStageInstanceRead } from "../model/types";

export interface MoveStageDialogProps {
  open: boolean;
  processUuid: string | null;
  stages: OffboardingStageInstanceRead[];
  currentStageUuid: string | null;
  onClose: () => void;
}

export function MoveStageDialog({
  open,
  processUuid,
  stages,
  currentStageUuid,
  onClose,
}: MoveStageDialogProps) {
  const [target, setTarget] = useState<string>("");
  const [note, setNote] = useState("");
  const mutation = useMoveProcessStageMutation();

  // Pre-select the next stage in sequence when opening — that's almost always
  // the intended target.
  useEffect(() => {
    if (open) {
      const sorted = [...stages].sort((a, b) => a.sequence - b.sequence);
      const currentIdx = sorted.findIndex((s) => s.uuid === currentStageUuid);
      const next = currentIdx >= 0 ? sorted[currentIdx + 1] : sorted[0];
      setTarget(next?.uuid ?? "");
      setNote("");
    }
  }, [open, stages, currentStageUuid]);

  const canSubmit = Boolean(target) && target !== currentStageUuid && !mutation.isPending;

  const handleSubmit = async () => {
    if (!processUuid || !canSubmit) return;
    try {
      await mutation.mutateAsync({
        uuid: processUuid,
        data: { to_stage_uuid: target, note: note.trim() || null },
      });
      showSuccessToast("Stage moved");
      onClose();
    } catch (e) {
      showErrorToast(getErrorMessage(e));
    }
  };

  const options = [...stages]
    .sort((a, b) => a.sequence - b.sequence)
    .filter((s) => s.uuid !== currentStageUuid);

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Move stage</DialogTitle>
          <DialogDescription>
            Jump the process to a different checkpoint — useful for re-do or fast-forward.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="target-stage">Target stage</Label>
            {stages.length === 0 ? (
              <p className="rounded-md border border-dashed px-3 py-4 text-sm text-muted-foreground">
                The backend returned no stages for this process — refresh the page or check the
                template. If the process is fresh, the stages may still be provisioning.
              </p>
            ) : options.length === 0 ? (
              <p className="rounded-md border border-dashed px-3 py-4 text-sm text-muted-foreground">
                This template has only one stage — there&apos;s nowhere else to move to.
              </p>
            ) : (
              <Select value={target} onValueChange={setTarget}>
                <SelectTrigger id="target-stage">
                  <SelectValue placeholder="Pick a stage" />
                </SelectTrigger>
                <SelectContent>
                  {options.map((s, idx) => (
                    <SelectItem key={s.uuid} value={s.uuid}>
                      <span className="flex items-center gap-2">
                        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span>{s.title}</span>
                        {s.is_final ? (
                          <span className="ml-1 text-[10px] uppercase tracking-wider text-muted-foreground/60">
                            final
                          </span>
                        ) : null}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="move-note">Note (optional)</Label>
            <Textarea
              id="move-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Why is this stage moving?"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit}>
            {mutation.isPending ? <Spinner className="mr-2" /> : null}
            Move
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
