"use client";

import { ReportingBoundary } from "@/shared/ui";

import { useCandidateDocumentsGridQuery } from "../../../hooks/use-candidate-documents-grid-query";
import { CandidateDocumentsSection } from "../sections";
import { TabColumns } from "./tab-columns";
import type { CandidateTabProps } from "./tab-props";

/** The Documents tab (Figma 5531:78423): the driver qualification file grid. */
export function DocumentsTab({ candidate, rail }: CandidateTabProps) {
  const { data: grid = null, isLoading, isError } = useCandidateDocumentsGridQuery(candidate.uuid);

  return (
    <TabColumns rail={rail}>
      <ReportingBoundary name="candidate-documents" variant="compact" fallbackClassName="h-64">
        {/* The driver qualification grid only — the old list of every candidate
            file left the tab (Q10 in docs/tasks/candidate-detail-redesign.md). */}
        <CandidateDocumentsSection
          candidateUuid={candidate.uuid}
          grid={grid}
          isLoading={isLoading}
          isError={isError}
          className="flex-1"
        />
      </ReportingBoundary>
    </TabColumns>
  );
}
