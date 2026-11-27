"use client";

import { ReportingBoundary } from "@/shared/ui";

import { InspectionsSummaryCards } from "./summary-cards";

/**
 * The five summary cards at the top of the page's white block (Figma
 * 6481:122563). The "FMCSA data through …" line that used to lead the page now
 * sits in the rail's "Where this list comes from" tooltip.
 */
export function InspectionsOverview() {
  return (
    <ReportingBoundary
      name="safety-inspections-summary"
      variant="compact"
      fallbackClassName="h-[106px]"
    >
      <InspectionsSummaryCards />
    </ReportingBoundary>
  );
}
