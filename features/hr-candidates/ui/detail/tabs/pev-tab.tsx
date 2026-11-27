"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ReportingBoundary } from "@/shared/ui";

import { useCandidateHiringCaseQuery } from "../../../hooks/use-candidate-hiring-case-query";
import { useCandidatePevQuery } from "../../../hooks/use-candidate-pev-query";
import { CandidateDetailSidebar } from "../candidate-detail-sidebar";
import { CandidatePevSection, PevDriverRightsCard, PevHowItWorksCard } from "../sections";
import { TabColumns } from "./tab-columns";
import type { CandidateTabProps } from "./tab-props";

/**
 * The PEV tab — previous employment verification (Figma 5546:80415, task 12),
 * on `GET /hr/hiring-cases/{uuid}/pev` (the candidate's uuid is its case's).
 * Its rail is its own (Figma 5546:80418): the Application tab's Main info, then
 * "How this works" and the driver's rights in place of the Documents checklist —
 * the last card fills the rail.
 *
 * Writes need `hiring_case:update` and an open case — but PEV is a post-hire
 * step, so a hired case (read-only elsewhere) keeps them; only an archived one
 * reads as history. Reads and downloads stay for anyone who can see the tab.
 */
export function PevTab({ candidate }: CandidateTabProps) {
  const canRead = useCan(PERMISSIONS.HIRING_CASE_READ);
  const canUpdate = useCan(PERMISSIONS.HIRING_CASE_UPDATE);
  const canReadDrugAlcohol = useCan(PERMISSIONS.DRUG_ALCOHOL_RESULT_READ);
  const { data: pev = null, isLoading, isError } = useCandidatePevQuery(candidate.uuid);
  // The Pipeline tab's query (same key): only its archive flag matters here.
  const { data: hiringCase } = useCandidateHiringCaseQuery(candidate.uuid);
  const canWrite = canUpdate && !hiringCase?.archived_at;

  return (
    <TabColumns
      rail={
        <CandidateDetailSidebar
          candidate={candidate}
          variant="application"
          belowMainInfo={
            <>
              <PevHowItWorksCard firstName={candidate.first_name} className="last:flex-1" />
              {pev ? (
                <PevDriverRightsCard
                  candidateUuid={candidate.uuid}
                  rights={pev.rights}
                  firstName={candidate.first_name}
                  canWrite={canWrite}
                  className="last:flex-1"
                />
              ) : null}
            </>
          }
        />
      }
    >
      <ReportingBoundary name="candidate-pev" variant="compact" fallbackClassName="h-64">
        <CandidatePevSection
          candidateUuid={candidate.uuid}
          pev={pev}
          isLoading={isLoading}
          isError={isError}
          canRead={canRead}
          canWrite={canWrite}
          canReadDrugAlcohol={canReadDrugAlcohol}
          firstName={candidate.first_name}
        />
      </ReportingBoundary>
    </TabColumns>
  );
}
