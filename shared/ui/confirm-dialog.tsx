"use client";

import type { ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/ui/components/alert-dialog";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  /** Confirm button label at rest. */
  confirmLabel?: ReactNode;
  /** Label shown next to the spinner while `isPending`; falls back to `confirmLabel`. */
  pendingLabel?: ReactNode;
  cancelLabel?: ReactNode;
  variant?: "destructive" | "default";
  /** Extra classes for `AlertDialogContent`, e.g. a width override like `sm:max-w-sm`. */
  contentClassName?: string;
  /** While true the dialog cannot be dismissed and both buttons are disabled. */
  isPending?: boolean;
  onConfirm: () => void;
}

/**
 * Canonical destructive-action confirmation (the AlertDialog pattern required
 * by the "delete needs confirmation" rule). Controlled by the caller: keep the
 * dialog open during the mutation and pass `isPending`, or close immediately
 * in `onConfirm` for fire-and-forget flows.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Delete",
  pendingLabel,
  cancelLabel = "Cancel",
  variant = "destructive",
  contentClassName,
  isPending = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && isPending) return;
        onOpenChange(next);
      }}
    >
      <AlertDialogContent className={contentClassName}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description !== undefined && (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{cancelLabel}</AlertDialogCancel>
          <Button variant={variant} disabled={isPending} onClick={onConfirm}>
            {isPending ? (
              <>
                <Spinner className="me-2 size-4" aria-hidden /> {pendingLabel ?? confirmLabel}
              </>
            ) : (
              confirmLabel
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
