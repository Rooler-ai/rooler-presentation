/**
 * Pure display formatters for Work Orders. Money/totals arrive from the API as
 * decimal strings; dates as ISO. Presentation only.
 */

import { formatDate, formatDateTime, formatMoney } from "@/shared/lib/format";

/** Decimal-string money → "$1,234.56" (— when missing, raw when non-numeric). */
export const formatWoMoney = formatMoney;

/** ISO date → "May 25, 2026" (— when missing/invalid). */
export const formatWoDate = formatDate;

/** ISO datetime → "May 25, 2026, 02:30 PM" (— when missing/invalid), on the app's fixed locale. */
export const formatWoDateTime = formatDateTime;

/**
 * The link text of a violation this work order repaired: "Inspection TX123 ·
 * Oct 13, 2026", "Inspection of Oct 13, 2026", or "Open the inspection".
 */
export const repairedViolationInspectionLabel = (violation: {
  report_number?: string | null;
  inspection_date?: string | null;
}): string => {
  const report = violation.report_number?.trim();
  const day = violation.inspection_date ? formatDate(violation.inspection_date) : "";
  const dated = day && day !== "—" ? day : "";
  if (report) return dated ? `Inspection ${report} · ${dated}` : `Inspection ${report}`;
  return dated ? `Inspection of ${dated}` : "Open the inspection";
};
