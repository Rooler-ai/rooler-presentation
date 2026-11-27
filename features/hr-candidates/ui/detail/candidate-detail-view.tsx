"use client";

import { useMemo, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import type { AppHrSchemasCandidateCandidateRead as CandidateRead } from "@/shared/api/generated/models";
import { ReportingBoundary } from "@/shared/ui";
import { SectionRouteTabs } from "@/shared/ui/section-route-tabs";

import { useCandidateHiringCaseQuery } from "../../hooks/use-candidate-hiring-case-query";
import { useCandidateInterviewsQuery } from "../../hooks/use-candidate-interviews-query";
import { useCandidateCaseRealtime } from "../../realtime/use-candidate-case-realtime";
import { CandidateDetailHeader } from "./candidate-detail-header";
import { CandidateDetailSidebar } from "./candidate-detail-sidebar";
import {
  CANDIDATE_DETAIL_TAB_PARAM,
  CANDIDATE_DETAIL_VISIBLE_TABS,
  isCandidateDetailTabValue,
  type CandidateDetailTabValue,
} from "./candidate-detail-tabs";
import { CandidateInterviewsSection, CandidateRailDocumentsCard } from "./sections";
import { ActivityTab, ApplicationTab, DocumentsTab, PevTab, PipelineTab } from "./tabs";

export interface CandidateDetailViewProps {
  data: CandidateRead;
  /** Where the back arrow goes — the `?from=` origin or the candidates board. */
  backHref: string;
  /** "+ New meeting" button for the Interviews header — composed in the app layer. */
  interviewsAction?: ReactNode;
}

/**
 * Candidate detail page (Figma 2778:42276): the 54px header, the Pipeline /
 * Application / FEV / Activity / Documents tab strip (`?tab=`), then the
 * active tab's body on the `surface-secondary` page, its blocks 4px apart.
 *
 * Each tab's body is its own file under `tabs/`. PEV is on the strip without a
 * body yet, and Review (today's interviews list) is hidden from it until its
 * frame arrives (docs/tasks/candidate-detail-redesign.md).
 */
export function CandidateDetailView({
  data: candidate,
  backHref,
  interviewsAction,
}: CandidateDetailViewProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // Live while the page is open: the case's hiring signals refetch what it shows.
  const { data: hiringCase } = useCandidateHiringCaseQuery(candidate.uuid);
  useCandidateCaseRealtime(candidate.uuid, hiringCase?.person_uuid);

  const tabParam = searchParams.get(CANDIDATE_DETAIL_TAB_PARAM);
  const activeTab: CandidateDetailTabValue = isCandidateDetailTabValue(tabParam)
    ? tabParam
    : "pipeline";

  // Each tab deep-links via `?tab=`, preserving any other params on the URL.
  const buildHref = useMemo(
    () => (tab: CandidateDetailTabValue) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(CANDIDATE_DETAIL_TAB_PARAM, tab);
      return `${pathname}?${params.toString()}`;
    },
    [pathname, searchParams],
  );

  const tabs = useMemo(
    () =>
      CANDIDATE_DETAIL_VISIBLE_TABS.map((tab) => ({
        href: buildHref(tab.value),
        label: tab.label,
        icon: tab.icon,
      })),
    [buildHref],
  );

  // The rail's "Documents" checklist, filling the rest of the rail under Main info. Its own
  // boundary: a crash in it leaves the rest of the page up.
  const documentsCard = (
    <ReportingBoundary name="candidate-rail-documents" variant="compact" fallbackClassName="h-64">
      <CandidateRailDocumentsCard candidateUuid={candidate.uuid} className="flex-1" />
    </ReportingBoundary>
  );
  // Every tab but Application shows the Pipeline rail (Main info's 8 rows + Documents).
  const rail = <CandidateDetailSidebar candidate={candidate} belowMainInfo={documentsCard} />;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary">
      <CandidateDetailHeader candidate={candidate} backHref={backHref} />

      <SectionRouteTabs
        aria-label="Candidate sections"
        variant="card"
        tabs={tabs}
        activeHref={buildHref(activeTab)}
        className="shrink-0 bg-surface p-3"
      />

      {/* `key`: each tab gets its own scroller, so a switch starts at the top
          instead of keeping the previous tab's scroll offset. */}
      {activeTab === "pipeline" ? (
        <PipelineTab key="pipeline" candidate={candidate} rail={rail} />
      ) : activeTab === "application" ? (
        <ApplicationTab
          key="application"
          candidate={candidate}
          rail={
            <CandidateDetailSidebar
              candidate={candidate}
              variant="application"
              belowMainInfo={documentsCard}
            />
          }
        />
      ) : activeTab === "pev" ? (
        // The PEV tab composes its own rail (Main info's 14 rows + "How this works" and the driver's rights).
        <PevTab key="pev" candidate={candidate} rail={null} />
      ) : activeTab === "activity" ? (
        <ActivityTab key="activity" candidate={candidate} rail={rail} />
      ) : activeTab === "documents" ? (
        <DocumentsTab key="documents" candidate={candidate} rail={rail} />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pt-1">
          {activeTab === "review" ? (
            <ReviewTabInterim candidateUuid={candidate.uuid} action={interviewsAction} />
          ) : null}
        </div>
      )}
    </div>
  );
}

/** Interim Review tab (task 9 replaces it from its frame): the interviews list. */
function ReviewTabInterim({
  candidateUuid,
  action,
}: {
  candidateUuid: string;
  action?: ReactNode;
}) {
  const { data: interviewsPage, isLoading } = useCandidateInterviewsQuery(candidateUuid);
  const interviews = useMemo(() => interviewsPage?.items ?? [], [interviewsPage]);

  return (
    <CandidateInterviewsSection
      interviews={interviews}
      isLoading={isLoading}
      action={action}
      className="flex-1"
    />
  );
}
