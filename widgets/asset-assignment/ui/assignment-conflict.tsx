"use client";

import { IconAlertTriangle } from "@/shared/ui/icons";

/**
 * The backend's 409 sentence inside the dialog ("… is on active trip 1234
 * (dispatched)") — the one thing that blocks an Unassign / Transfer (D27), so
 * it stays in view next to the form instead of fading with a toast.
 */
export function AssignmentConflict({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-line bg-surface-secondary p-3 text-sm text-label"
    >
      <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-red" aria-hidden />
      <span>{message}</span>
    </div>
  );
}
