/**
 * P&L report feature — public API.
 * Native P&L (`GET /reports/pnl`): gross, salary, every expense type, fuel,
 * toll, and fleet maintenance, netting to P&L, per driver/dispatcher/truck
 * for a date range. A pure aggregate — no querykit filters, no pagination.
 */
export { PnlReportTable } from "./ui";
