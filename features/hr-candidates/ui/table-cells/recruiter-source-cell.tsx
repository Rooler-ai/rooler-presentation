"use client";

import { useCallback } from "react";

import { AssigneeSelect } from "@/entities/member";
import { getErrorMessage } from "@/shared/lib/errors";
import { cn } from "@/shared/lib/cn";
import { showErrorToast, showSuccessToast, TruncatedText } from "@/shared/ui";
import { IconFileSearch02, IconUser02 } from "@/shared/ui/icons";

import { useUpdateCandidateMutation } from "../../hooks/use-candidate-mutations";
import type { CandidateRow } from "../../model/candidate-row";

/** "Indeed", or "Referral · Kevin Walsh" when someone referred the candidate. */
const sourceLabel = (row: CandidateRow): string | null => {
  if (row.sourceName && row.referrerName) return `${row.sourceName} · ${row.referrerName}`;
  return row.sourceName ?? row.referrerName ?? null;
};

/**
 * Recruiter & Source column (Figma 6951:86693): the recruiter as flat 14px text
 * behind a user icon ("Unassigned" when none) over the source in 12px. With
 * `candidate:update` the recruiter line is the trigger of the shared
 * `AssigneeSelect` (the same PATCH `assigned_recruiter_user_uuid` as the kanban
 * card's `RecruiterPicker`, which draws a bare 12px name instead of this line).
 */
export function RecruiterSourceCell({ row, canUpdate }: { row: CandidateRow; canUpdate: boolean }) {
  const update = useUpdateCandidateMutation();
  const source = sourceLabel(row);

  const handleChange = useCallback(
    (uuid: string | null) => {
      if (uuid === row.recruiterUuid) return;
      update.mutate(
        { uuid: row.id, data: { assigned_recruiter_user_uuid: uuid } },
        {
          onSuccess: () => showSuccessToast(uuid ? "Recruiter assigned." : "Recruiter unassigned."),
          onError: (err) => showErrorToast(getErrorMessage(err)),
        },
      );
    },
    [row.id, row.recruiterUuid, update],
  );

  const recruiterLine = (
    <>
      <IconUser02 aria-hidden className="size-4 shrink-0 text-label-secondary" />
      <TruncatedText>{row.recruiterName ?? "Unassigned"}</TruncatedText>
    </>
  );
  const recruiterClass = "flex min-w-0 max-w-full items-center gap-1 text-sm/5 text-label";

  return (
    <span className="flex min-w-0 flex-col gap-1">
      {canUpdate ? (
        <AssigneeSelect
          value={row.recruiterUuid}
          onChange={handleChange}
          noneLabel="Unassigned"
          knownPeople={
            row.recruiterUuid ? [{ uuid: row.recruiterUuid, full_name: row.recruiterName }] : []
          }
        >
          <button
            type="button"
            aria-label="Change recruiter"
            disabled={update.isPending}
            className={cn(
              recruiterClass,
              "w-fit rounded-md text-left outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-wait",
            )}
          >
            {recruiterLine}
          </button>
        </AssigneeSelect>
      ) : (
        <span className={recruiterClass}>{recruiterLine}</span>
      )}
      <span className="flex min-w-0 items-center gap-1 text-xs/4 text-label-secondary">
        <IconFileSearch02 aria-hidden className="size-4 shrink-0" />
        {source ? (
          <TruncatedText>{source}</TruncatedText>
        ) : (
          <span className="text-label-tertiary">—</span>
        )}
      </span>
    </span>
  );
}
