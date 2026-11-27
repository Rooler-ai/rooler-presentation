"use client";

import { ArrowRight } from "lucide-react";

import { ConfirmDialog, useScopedRouter } from "@/shared/ui";

export interface HireInterceptDialogProps {
  open: boolean;
  candidateUuid: string | null;
  onClose: () => void;
}

/**
 * Intercepts a move into Hired from the table or the kanban: hiring goes
 * through Move to Active on the candidate page (it creates the driver and takes
 * the contract terms), never a plain stage move — the backend answers 409
 * "Use Move to Active to hire" anyway.
 */
export function HireInterceptDialog({ open, candidateUuid, onClose }: HireInterceptDialogProps) {
  const router = useScopedRouter();

  const handleOpen = () => {
    if (candidateUuid) {
      router.push(`/hr/candidates/${candidateUuid}`);
    }
    onClose();
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title="Hiring needs Move to Active"
      description="Moving a candidate into Hired creates a driver record and takes the contract terms — it can't be done by dragging or picking the stage. Open the candidate and use Move to Active."
      variant="default"
      confirmLabel={
        <>
          Open candidate to hire
          <ArrowRight className="ml-2 h-4 w-4" />
        </>
      }
      onConfirm={handleOpen}
    />
  );
}
