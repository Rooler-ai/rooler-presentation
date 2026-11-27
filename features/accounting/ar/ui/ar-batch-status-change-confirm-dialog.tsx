"use client";

import { useEffect, useId, useState } from "react";
import { Loader2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/components/alert-dialog";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Label } from "@/shared/ui/components/label";

export type ArBatchStatusChangeConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isPending?: boolean;
  onConfirm: (syncLoads: boolean) => void;
};

export function ArBatchStatusChangeConfirmDialog({
  open,
  onOpenChange,
  isPending = false,
  onConfirm,
}: ArBatchStatusChangeConfirmDialogProps) {
  const syncLoadsCheckboxId = useId();
  const [syncLoads, setSyncLoads] = useState(false);

  useEffect(() => {
    if (open) setSyncLoads(false);
  }, [open]);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="gap-3 p-4 sm:max-w-sm">
        <AlertDialogHeader className="gap-1">
          <AlertDialogTitle className="text-base">Change all loads?</AlertDialogTitle>
        </AlertDialogHeader>

        <div className="flex items-center gap-2">
          <Checkbox
            id={syncLoadsCheckboxId}
            checked={syncLoads}
            disabled={isPending}
            onCheckedChange={(checked) => setSyncLoads(checked === true)}
          />
          <Label htmlFor={syncLoadsCheckboxId} className="cursor-pointer text-sm font-normal">
            Apply to all loads
          </Label>
        </div>

        <AlertDialogFooter className="gap-2 sm:gap-2">
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <Button type="button" disabled={isPending} onClick={() => onConfirm(syncLoads)}>
            {isPending ? (
              <>
                <Loader2 className="me-2 size-4 animate-spin" aria-hidden />
                Updating…
              </>
            ) : (
              "Confirm"
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
