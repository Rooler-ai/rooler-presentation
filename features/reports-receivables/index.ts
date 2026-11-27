/**
 * Receivables report feature — public API.
 * Read-only, one-row-per-invoiced-load report (`GET /reports/receivables`)
 * with terms-based aging computed per row. The grouped-by-customer and
 * aging-matrix views are separate, not-yet-built features.
 */
export { ReceivablesReportTable } from "./ui";
export { InvoiceSummaryTable } from "./ui";
export { AgingReportTable } from "./ui";
