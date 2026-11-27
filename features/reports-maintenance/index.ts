/**
 * Maintenance report feature — public API.
 * Read-only, selection-wide Maintenance report (`GET /reports/maintenance`) —
 * every work order with its parts/labor line items, filterable by
 * truck/trailer/vendor/status/date/etc.
 */
export { MaintenanceReportTable } from "./ui";
