"use client";

import { ReportingBoundary } from "@/shared/ui";

import { useCandidateApplicationQuery } from "../../../hooks/use-candidate-application-query";
import {
  candidateAddress,
  candidateDrivingExperience,
  hasApplicationAnswers,
} from "../../../lib/application-from-candidate";
import {
  AccidentsViolationsCard,
  AddressCard,
  DrivingExperienceCard,
  EmploymentHistoryCard,
  LicenseCard,
} from "../sections";
import { ApplicationNotices } from "../sections/application";
import { ApplicationToolbar } from "../sections/application/application-toolbar";
import { TabColumns } from "./tab-columns";
import type { CandidateTabProps } from "./tab-props";

/**
 * The Application tab (Figma 5391:97928): the driver's application, card per
 * section, from `GET /hr/hiring-cases/{uuid}/application`. With nothing on
 * file (`source: "empty"`) the server still sends five all-empty sections —
 * the tab shows the notice instead, and only Address and Driving experience
 * stay, with what the candidate record holds (its city and state, its
 * experience years; `lib/application-from-candidate.ts`). Above the cards, the
 * toolbar: downloads and version history (hidden while nothing is on file).
 */
export function ApplicationTab({ candidate, rail }: CandidateTabProps) {
  const { data: application = null, isLoading } = useCandidateApplicationQuery(candidate.uuid);
  const answered = hasApplicationAnswers(application);
  const shown = answered ? application : null;

  return (
    <TabColumns rail={rail}>
      {application && application.source !== "empty" ? (
        <ReportingBoundary name="candidate-application-toolbar" variant="compact">
          <ApplicationToolbar candidate={candidate} application={application} />
        </ReportingBoundary>
      ) : null}
      <ReportingBoundary name="candidate-application" variant="compact" fallbackClassName="h-64">
        {application ? <ApplicationNotices application={application} /> : null}
        <AddressCard
          address={candidateAddress(candidate, application)}
          answered={answered}
          isLoading={isLoading}
          caseUuid={candidate.uuid}
        />
        <LicenseCard
          license={shown?.license ?? null}
          isLoading={isLoading}
          caseUuid={candidate.uuid}
        />
        <EmploymentHistoryCard
          employment={shown?.employment ?? null}
          isLoading={isLoading}
          caseUuid={candidate.uuid}
        />
        <AccidentsViolationsCard
          accidents={shown?.accidents ?? null}
          isLoading={isLoading}
          caseUuid={candidate.uuid}
        />
        <DrivingExperienceCard
          experience={candidateDrivingExperience(candidate, application)}
          answered={answered}
          isLoading={isLoading}
          caseUuid={candidate.uuid}
        />
      </ReportingBoundary>
    </TabColumns>
  );
}
