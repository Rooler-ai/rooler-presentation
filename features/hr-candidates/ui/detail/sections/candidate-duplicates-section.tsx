"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

import type {
  AppHrSchemasCandidateCandidateRead as CandidateRead,
  DuplicateRead,
} from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast, showInfoToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconEye, IconGitMerge } from "@/shared/ui/icons";

import {
  findDuplicateCaseUuid,
  useMergeDuplicateMutation,
} from "../../../hooks/use-candidate-duplicate-actions";
import { candidateInitials } from "../../../lib/candidate-initials";

export interface CandidateDuplicatesSectionProps {
  candidate: CandidateRead;
  /** The case's person — the merge's survivor side. `null` before the case has one. */
  personUuid: string | null;
  duplicates: DuplicateRead[];
  isLoading: boolean;
}

/** "email" / "email or phone" — every field the rows matched on. */
export const matchedFields = (duplicates: DuplicateRead[]) =>
  Array.from(new Set(duplicates.flatMap((d) => d.matched_on))).join(" or ");

/** One row's "Matched on same …" — the fields that pair shares. */
const rowMatchedOn = (record: DuplicateRead) => record.matched_on.join(" and ");

/**
 * "Duplicate Records Found" (Figma 2781:43783): the first block of the
 * Pipeline tab, shown only when the case's `duplicates` (flagged pairs, never
 * merged automatically) are there — title, a one-line explainer, then the
 * matches as 64px rows on the card background (initials, name, "Added … ·
 * Matched on same …", View / Merge).
 *
 * A row names the other person, not a case: View reads that person to open
 * their case; Merge keeps the record with the submitted application (the
 * server's call) and lands on the surviving case when it isn't this one.
 */
export const CandidateDuplicatesSection = React.memo(function CandidateDuplicatesSection({
  candidate,
  personUuid,
  duplicates,
  isLoading,
}: CandidateDuplicatesSectionProps) {
  const router = useRouter();
  const { candidatePageHref } = useEntityDetailUrlOpeners();
  const canView = useCan(PERMISSIONS.PERSON_READ);
  const canMerge = useCan(PERMISSIONS.PERSON_MERGE);
  const merge = useMergeDuplicateMutation(candidate.uuid);
  const [opening, setOpening] = useState<string | null>(null);

  // Most candidates have no duplicates — the block appears only once the
  // answer is in, rather than flashing a skeleton that then vanishes.
  if (isLoading || duplicates.length === 0) return null;

  const name = candidate.full_name || "This candidate";
  const count = duplicates.length;

  const view = async (record: DuplicateRead) => {
    setOpening(record.flag_uuid);
    try {
      const caseUuid = await findDuplicateCaseUuid(record.person_uuid);
      if (caseUuid) router.push(candidatePageHref(caseUuid));
      else showInfoToast(`${record.display_name} has no hiring record to open.`);
    } catch (error) {
      showApiErrorToast(error, "Couldn't open that record.");
    } finally {
      setOpening(null);
    }
  };

  const mergeWith = (record: DuplicateRead) => {
    if (!personUuid) return;
    merge.mutate(
      { personUuid, duplicatePersonUuid: record.person_uuid },
      {
        onSuccess: (result) => {
          showSuccessToast(result.message);
          if (result.survivor_case_uuid && result.survivor_case_uuid !== candidate.uuid) {
            router.replace(candidatePageHref(result.survivor_case_uuid));
          }
        },
        onError: (error) => showApiErrorToast(error, "Couldn't merge these records."),
      },
    );
  };

  return (
    <section className="flex flex-col gap-2 bg-surface p-3">
      <div className="flex flex-col font-medium">
        <h2 className="text-lg/6.5 text-label">Duplicate Records Found</h2>
        <p className="text-sm/5 text-label-tertiary">
          {name} has {count} other {count === 1 ? "record" : "records"} that matched on the same{" "}
          {matchedFields(duplicates)}. This profile can look empty while the details sit on one of
          those records.
        </p>
      </div>

      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface-card">
        {duplicates.map((record) => (
          <li key={record.flag_uuid} className="flex h-16 items-center justify-between gap-3 px-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-sm/4.75 font-semibold text-label">
                {candidateInitials(record.display_name, "", "")}
              </span>
              <div className="min-w-0">
                <p
                  className="truncate text-sm/4.75 font-semibold text-label"
                  title={record.display_name}
                >
                  {record.display_name}
                </p>
                <p className="truncate text-sm/5.5 font-medium text-label-tertiary">
                  {record.created_at ? `Added ${formatDate(record.created_at)} · ` : ""}Matched on
                  same {rowMatchedOn(record)}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {canView ? (
                <Button
                  variant="outline"
                  className="h-9 px-3"
                  disabled={opening === record.flag_uuid}
                  onClick={() => void view(record)}
                >
                  <IconEye className="size-4" aria-hidden="true" />
                  View
                  <span className="sr-only"> {record.display_name}</span>
                </Button>
              ) : null}
              {canMerge ? (
                <Button
                  className="h-9 rounded-[10px] px-3"
                  disabled={!personUuid || merge.isPending}
                  onClick={() => mergeWith(record)}
                >
                  <IconGitMerge className="size-4" aria-hidden="true" />
                  Merge
                  <span className="sr-only"> with {record.display_name}</span>
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
});
