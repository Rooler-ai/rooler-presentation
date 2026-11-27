"use client";

import { useState } from "react";

import type { CaseMatchRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconAlertTriangle } from "@/shared/ui/icons";
import { hiringStageLabel } from "@/entities/hr-pipeline";

import { ReengageCaseDialog } from "../../detail/case-lifecycle-dialogs";

/**
 * Add candidate › "Duplicates, checked as you type": every match on this
 * phone/email, newest first. A visible match offers the existing record (or
 * Re-engage when archived — a new case in Lead, which then opens and Add
 * candidate closes) instead of a second card — it doesn't block Add to New
 * lead, since a duplicate is only ever flagged, never merged.
 */
export function CandidateMatchBanner({
  matches,
  onReengaged,
}: {
  matches: CaseMatchRead[];
  /** Re-engage opened a new case: Add candidate closes before it opens. */
  onReengaged: () => void;
}) {
  if (matches.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface-secondary p-2.5">
      {matches.map((match, index) => (
        <MatchRow key={match.case_uuid ?? index} match={match} onReengaged={onReengaged} />
      ))}
    </div>
  );
}

function MatchRow({ match, onReengaged }: { match: CaseMatchRead; onReengaged: () => void }) {
  const { candidatePageHref } = useEntityDetailUrlOpeners();
  const [reengageOpen, setReengageOpen] = useState(false);
  // `can_reengage` reads the case only; the route also wants the viewer's
  // `hiring_case:archive` (`POST /hr/hiring-cases/{uuid}/re-engage`).
  const canArchive = useCan(PERMISSIONS.HIRING_CASE_ARCHIVE);

  if (!match.visible) {
    return (
      <p className="flex items-center gap-1.5 text-xs font-medium text-label-tertiary">
        <IconAlertTriangle className="size-3.5 shrink-0" aria-hidden />
        On file at another company.
      </p>
    );
  }

  const stage = hiringStageLabel(match.stage) || null;

  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="min-w-0 truncate font-medium text-label">
        {match.name ?? "A candidate"}
        {match.case_number ? ` · #${match.case_number}` : ""}
        {stage ? ` · ${stage}` : ""}
        {match.archived ? " · Archived" : ""}
      </span>
      {match.open && match.case_uuid ? (
        <ScopedLink
          href={candidatePageHref(match.case_uuid)}
          className="shrink-0 font-medium text-primary underline underline-offset-2"
        >
          Open record
        </ScopedLink>
      ) : match.can_reengage && canArchive && match.case_uuid ? (
        <>
          <Button
            type="button"
            variant="outline"
            className="h-7 shrink-0 rounded-lg px-2 text-xs"
            onClick={() => setReengageOpen(true)}
          >
            Re-engage
          </Button>
          <ReengageCaseDialog
            caseUuid={match.case_uuid}
            name={match.name ?? "the candidate"}
            open={reengageOpen}
            onOpenChange={setReengageOpen}
            onReengaged={onReengaged}
          />
        </>
      ) : null}
    </div>
  );
}
