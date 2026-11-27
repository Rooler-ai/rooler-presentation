"use client";

import type { CaseDetailRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { formatDate } from "@/shared/lib/format";
import { ScopedLink } from "@/shared/ui";

import { CLEARINGHOUSE_QUERY_NOTE, DRUG_TEST_REASONS } from "../../../lib/resurface";

const LINK_CLASS = "shrink-0 text-sm font-medium text-primary underline underline-offset-2";

/** "Eligible again on {date}" / "Check in on {date}" / "Won't come back as Eligible again." */
function eligibleAgainLine(hiringCase: CaseDetailRead): string {
  if (hiringCase.resurfaced_at) return "Eligible again now — in the Lead column";
  if (!hiringCase.eligible_again_on) return "Won't come back as Eligible again";
  // An unmasked Clearinghouse / drug-test archive: the date is a check-in.
  return DRUG_TEST_REASONS.has(hiringCase.archived_reason ?? "")
    ? `Check in on ${formatDate(hiringCase.eligible_again_on)}`
    : `Eligible again on ${formatDate(hiringCase.eligible_again_on)}`;
}

/**
 * The top of the Pipeline tab for a case with a resurfacing story
 * (stages-and-archive.md §6–7): an archived case's reason, when the person
 * comes back as "Eligible again" and why, the Clearinghouse note — and the
 * links both ways between an archived case and the new case Re-engage opened
 * from it (`reengaged_case_uuid` ↔ `previous_case_uuid`). The reason and the
 * explanation come masked from the server for a drug-test archive read
 * without `drug_test:read`. Hidden for an open case with no previous one.
 */
export function CaseArchiveSection({ hiringCase }: { hiringCase: CaseDetailRead | undefined }) {
  const { candidatePageHref } = useEntityDetailUrlOpeners();
  if (!hiringCase) return null;
  const archived = hiringCase.archived_at != null;
  const previous = hiringCase.previous_case_uuid;
  const next = hiringCase.reengaged_case_uuid;
  if (!archived && !previous && !next) return null;

  return (
    <section className="flex flex-col gap-2 bg-surface p-3">
      <h2 className="text-lg/6 font-semibold text-label">{archived ? "Archived" : "Re-engaged"}</h2>
      <div className="flex flex-col divide-y divide-line rounded-2xl border border-line">
        {archived ? (
          <div className="flex flex-col gap-0.5 p-3">
            <p className="text-sm/5 font-semibold text-label">
              {hiringCase.archived_reason_label ?? "Archived"}
              <span className="font-medium text-label-tertiary">
                {" · "}
                {formatDate(hiringCase.archived_at)}
              </span>
            </p>
            {next ? null : (
              <p className="text-sm/5 font-medium text-label-secondary">
                {eligibleAgainLine(hiringCase)}
                {hiringCase.eligible_again_because && !hiringCase.resurfaced_at
                  ? ` · ${hiringCase.eligible_again_because}`
                  : ""}
              </p>
            )}
            {hiringCase.needs_clearinghouse_query && !next ? (
              <p className="text-sm/5 font-medium text-label-secondary">
                {CLEARINGHOUSE_QUERY_NOTE}
              </p>
            ) : null}
          </div>
        ) : null}
        {next ? (
          <div className="flex items-center justify-between gap-3 p-3">
            <p className="text-sm/5 font-medium text-label-secondary">
              Re-engaged as a new case in the pipeline.
            </p>
            <ScopedLink href={candidatePageHref(next)} className={LINK_CLASS}>
              Open the new case
            </ScopedLink>
          </div>
        ) : null}
        {previous ? (
          <div className="flex items-center justify-between gap-3 p-3">
            <p className="text-sm/5 font-medium text-label-secondary">
              Re-engaged from an archived case.
            </p>
            <ScopedLink href={candidatePageHref(previous)} className={LINK_CLASS}>
              Open the archived case
            </ScopedLink>
          </div>
        ) : null}
      </div>
    </section>
  );
}
