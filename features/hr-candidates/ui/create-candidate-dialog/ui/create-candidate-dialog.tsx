"use client";

import { CreateCandidateForm } from "./create-candidate-form";

export interface CreateCandidateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * "Add candidate" (2026-11-06 design) on the standard `FormModal` shell — a
 * fresh form every time it opens (unmounted while closed), so a cancelled
 * attempt never leaves stale values for the next one.
 */
export function CreateCandidateDialog({ open, onOpenChange }: CreateCandidateDialogProps) {
  if (!open) return null;
  return (
    <CreateCandidateForm
      onCancel={() => onOpenChange(false)}
      onCreated={() => onOpenChange(false)}
    />
  );
}
