"use client";

import { ReportingBoundary } from "@/shared/ui";

import { NoticesTable } from "./notices/notices-table";

/**
 * Fleet › Insurance "Notices" tab — the unit notices Rooler drafts for the
 * insurer when a truck or trailer joins or leaves the fleet
 * (`docs/guides/fleet/05-insurance-notices-and-reports.md`).
 */
export function InsuranceNoticesPanel() {
  return (
    <ReportingBoundary name="fleet-insurance-notices">
      <NoticesTable />
    </ReportingBoundary>
  );
}
