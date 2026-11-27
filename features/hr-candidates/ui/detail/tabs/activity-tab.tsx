"use client";

import { useSearchParams } from "next/navigation";

import { ReportingBoundary } from "@/shared/ui";

import { useCandidateActivityFeed } from "../../../hooks/use-candidate-activity-feed";
import { useCandidateHiringCaseQuery } from "../../../hooks/use-candidate-hiring-case-query";
import { CANDIDATE_DETAIL_TAB_PARAM } from "../candidate-detail-tabs";
import { CandidateActivitySection } from "../sections";
import { TabColumns } from "./tab-columns";
import type { CandidateTabProps } from "./tab-props";

/** The Activity tab (Figma 5469:91851): the case's feed. */
export function ActivityTab({ candidate, rail }: CandidateTabProps) {
  const { data: hiringCase } = useCandidateHiringCaseQuery(candidate.uuid);
  const feed = useCandidateActivityFeed(candidate.uuid, hiringCase?.steps);

  // This page on the PEV tab, other params kept — where "Open PEV" leads.
  // Scope-relative (rendered through `ScopedLink`, which re-adds `?company=`).
  const searchParams = useSearchParams();
  const pevParams = new URLSearchParams(searchParams.toString());
  pevParams.delete("company");
  pevParams.set(CANDIDATE_DETAIL_TAB_PARAM, "pev");
  const pevHref = `/hr/candidates/${candidate.uuid}?${pevParams.toString()}`;

  return (
    <TabColumns rail={rail}>
      <ReportingBoundary name="candidate-activity" variant="compact" fallbackClassName="h-64">
        <CandidateActivitySection
          candidate={candidate}
          duplicates={hiringCase?.duplicates ?? []}
          entries={feed.entries}
          isLoading={feed.isLoading}
          hasMore={feed.hasMore}
          isLoadingMore={feed.isLoadingMore}
          onLoadMore={feed.loadMore}
          showTasks={feed.tasksVisible}
          pevHref={pevHref}
        />
        {/* No Notes here (Q5 in docs/tasks/candidate-detail-redesign.md): the
            frame has none; `NotesPanel` stays in the codebase for when the
            designer places it. */}
      </ReportingBoundary>
    </TabColumns>
  );
}
