"use client";

import { ReportsTable } from "./reports/reports-table";

/**
 * Fleet › Insurance › Reports — the usage reports of the coverages that
 * report usage, their per-unit rows, the CSV / PDF, sending, and the yearly
 * audit export (`docs/guides/fleet/05-insurance-notices-and-reports.md`).
 */
export function InsuranceReportsPanel() {
  return <ReportsTable />;
}
