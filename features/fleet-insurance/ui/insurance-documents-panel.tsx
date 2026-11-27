"use client";

import { ReportingBoundary } from "@/shared/ui/error-boundary";

import { DocumentUploadSection } from "./documents/document-upload-section";
import { DocumentsListSection } from "./documents/documents-list-section";
import { ScheduleCheckSection } from "./documents/schedule-check-section";

/**
 * Fleet › Insurance "Documents" tab (`docs/guides/fleet/06`): the schedule
 * check on top, then the upload, then the uploaded documents — each opens its
 * review at `/fleet/insurance/documents/{uuid}`.
 */
export function InsuranceDocumentsPanel() {
  return (
    <div className="flex flex-col gap-1">
      <ReportingBoundary name="fleet-insurance/schedule-check" variant="compact">
        <ScheduleCheckSection />
      </ReportingBoundary>
      <ReportingBoundary name="fleet-insurance/document-upload" variant="compact">
        <DocumentUploadSection />
      </ReportingBoundary>
      <ReportingBoundary name="fleet-insurance/documents-list" variant="compact">
        <DocumentsListSection />
      </ReportingBoundary>
    </div>
  );
}
