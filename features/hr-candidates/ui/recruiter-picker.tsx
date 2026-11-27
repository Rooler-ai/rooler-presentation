"use client";

import { useCallback } from "react";

import { AssigneeSelect } from "@/entities/member";
import { showErrorToast, showSuccessToast, TruncatedText } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { useUpdateCandidateMutation } from "../hooks/use-candidate-mutations";

export interface RecruiterPickerProps {
  candidateUuid: string;
  currentUuid: string | null;
  /** The current recruiter's display name; `null` → "Unassigned". */
  currentName: string | null;
  className?: string;
}

/**
 * The kanban card's "recruiter:" value (Figma 6968:120299): the recruiter's
 * name as plain 12px text, "Unassigned" muted. With `candidate:update` the name
 * is the trigger of the shared `AssigneeSelect`, which PATCHes
 * `assigned_recruiter_user_uuid`. The trigger is our own, so the picker doesn't
 * resolve the selected user — a board of cards would otherwise fire one user
 * read per card. Clicks and pointer presses stay out of the card (no open, no
 * drag).
 */
export function RecruiterPicker({
  candidateUuid,
  currentUuid,
  currentName,
  className,
}: RecruiterPickerProps) {
  const updateMutation = useUpdateCandidateMutation();
  const canUpdate = useCan(PERMISSIONS.CANDIDATE_UPDATE);

  const handleChange = useCallback(
    (uuid: string | null) => {
      if (uuid === currentUuid) return;
      updateMutation.mutate(
        { uuid: candidateUuid, data: { assigned_recruiter_user_uuid: uuid } },
        {
          onSuccess: () => showSuccessToast(uuid ? "Recruiter assigned." : "Recruiter unassigned."),
          onError: (err) => showErrorToast(getErrorMessage(err)),
        },
      );
    },
    [candidateUuid, currentUuid, updateMutation],
  );

  const valueClass = cn(
    "inline-flex min-w-0 max-w-full items-center text-xs",
    currentName ? "text-label" : "text-label-tertiary",
  );
  const label = <TruncatedText>{currentName ?? "Unassigned"}</TruncatedText>;

  if (!canUpdate) return <span className={cn(valueClass, className)}>{label}</span>;

  return (
    <div
      className={cn("inline-flex min-w-0 max-w-full", className)}
      // Don't bubble: the kanban card opens the candidate on click and starts a
      // drag on pointer-down — neither should fire from the picker.
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <AssigneeSelect
        value={currentUuid}
        onChange={handleChange}
        noneLabel="Unassigned"
        knownPeople={currentUuid ? [{ uuid: currentUuid, full_name: currentName }] : []}
      >
        <button
          type="button"
          aria-label="Change recruiter"
          disabled={updateMutation.isPending}
          className={cn(
            valueClass,
            "rounded-sm text-left outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-wait",
          )}
        >
          {label}
        </button>
      </AssigneeSelect>
    </div>
  );
}
