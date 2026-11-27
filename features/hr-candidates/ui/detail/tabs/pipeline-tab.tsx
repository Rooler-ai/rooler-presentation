"use client";

import { useMemo } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DataPendingNotice, ReportingBoundary } from "@/shared/ui";

import { useCandidateHiringCaseQuery } from "../../../hooks/use-candidate-hiring-case-query";
import { toOnboardingSteps } from "../../../lib/to-onboarding-steps";
import {
  CandidateDuplicatesSection,
  CandidateOnboardingStepsSection,
  CandidateWaitingOnSection,
} from "../sections";
import { RejectionPendingNotice } from "../rejection-pending-notice";
import { CaseArchiveSection } from "../sections/case-archive-section";
import { TabColumns } from "./tab-columns";
import type { CandidateTabProps } from "./tab-props";

/**
 * The Pipeline tab (Figma 2778:42276): a pending rejection (adverse action
 * notices running), the archive / re-engage block (when they come back, links
 * to the previous or the new case), Duplicate Records Found, What we are waiting on and
 * Onboarding steps — all from the hiring case
 * (`GET /hr/hiring-cases/{uuid}`, docs/guides/hr/02).
 */
export function PipelineTab({ candidate, rail }: CandidateTabProps) {
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);
  const { data: hiringCase, isLoading, isError } = useCandidateHiringCaseQuery(candidate.uuid);
  const duplicates = useMemo(() => hiringCase?.duplicates ?? [], [hiringCase]);
  const blockers = useMemo(() => hiringCase?.blockers ?? [], [hiringCase]);
  const steps = useMemo(() => toOnboardingSteps(hiringCase?.steps ?? []), [hiringCase]);

  return (
    <TabColumns rail={rail}>
      {/* One boundary per tab column: a crash in a block is reported as that
          column and the header, tabs and rail stay up (error-handling.md §2.4). */}
      <ReportingBoundary name="candidate-pipeline" variant="compact" fallbackClassName="h-64">
        <RejectionPendingNotice hiringCase={hiringCase} />
        <CaseArchiveSection hiringCase={hiringCase} />
        <CandidateDuplicatesSection
          candidate={candidate}
          personUuid={hiringCase?.person_uuid ?? null}
          duplicates={duplicates}
          isLoading={isLoading}
        />
        <CandidateWaitingOnSection blockers={blockers} isLoading={isLoading} />
        {/* The three blocks hide themselves when empty — say why the tab is bare
            instead of leaving it blank. */}
        <PipelineNotice
          canRead={canRead}
          isError={isError}
          noSteps={Boolean(hiringCase) && steps.length === 0}
        />
        <CandidateOnboardingStepsSection
          candidateUuid={candidate.uuid}
          steps={steps}
          readOnly={Boolean(hiringCase?.read_only)}
          isLoading={isLoading}
        />
      </ReportingBoundary>
    </TabColumns>
  );
}

/**
 * Why the Pipeline tab has nothing to show: no `hiring_case:read` (the case
 * isn't read at all), the read failed, or the case has no steps — a candidate
 * added through the old `POST /hr/candidates` gets none (`build_steps=False`)
 * until the backend's `scripts/hiring/backfill_case_steps.py` builds them.
 */
function PipelineNotice({
  canRead,
  isError,
  noSteps,
}: {
  canRead: boolean;
  isError: boolean;
  noSteps: boolean;
}) {
  const notice = !canRead
    ? {
        title: "No access to the hiring pipeline",
        detail: "Ask an admin for the hiring case read permission to see this candidate's steps.",
      }
    : isError
      ? { title: "Couldn't load the hiring pipeline", detail: "Reload the page to try again." }
      : noSteps
        ? {
            title: "No hiring steps yet",
            detail:
              "This candidate was added before the hiring pipeline, so no steps were built for them.",
          }
        : null;
  if (!notice) return null;

  return (
    <section className="flex flex-1 flex-col bg-surface p-3">
      <DataPendingNotice title={notice.title} detail={notice.detail} />
    </section>
  );
}
