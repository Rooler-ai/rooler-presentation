/** Keys from `GET /api/v1/exports/tables` — keep in sync with backend registry. */
export const EXPORT_TABLE_KEYS = {
  contacts: "contacts",
  places: "places",
  loads: "loads",
  completed_loads: "completed_loads",
  drivers: "drivers",
  trucks: "trucks",
  trailers: "trailers",
  brokers: "brokers",
  claims: "claims",
  ar_batches: "ar_batches",
  fuel_stops: "fuel_stops",
  live_board: "live_board",
  issues: "issues",
  driver_payroll_lines: "driver_payroll_lines",
  payroll_runs: "payroll_runs",
  // Backend registered the AR invoices export as `invoices` (not `ar_invoices`).
  ar_invoices: "invoices",

  // Reports section (`/reports/*`) — a report table key is a DIFFERENT export
  // than its same-named operational table, not a duplicate of one above:
  //  - `work_orders` ≠ the pre-existing maintenance-history key.
  //  - `receivables` ≠ `invoices` (no aging fields on the invoices export).
  //  - `payroll_history` ≠ `driver_payroll_lines` (no fuel/toll/balance
  //    aggregation on the settlement-lines export).
  // `loads` (Trips report) and `claims` (Claims report) reuse the entries above as-is.
  fuel_transactions: "fuel_transactions",
  toll_transactions: "toll_transactions",
  work_orders: "work_orders",
  inspections: "inspections",
  receivables: "receivables",
  payroll_adjustments: "payroll_adjustments",
  payroll_history: "payroll_history",
  pnl: "pnl",
  ifta: "ifta",

  // The gross board (BAC-429): one row per board row (load, draft, event);
  // `query.params` takes the board's own filters — `dispatcher_uuid[]`,
  // `team_uuid[]`, `driver_uuid[]`, `start_date`, `end_date`, `include_drafts`.
  gross_board: "gross_board",
  // Inventory assets (BAC-521): `query.filters` / `query.search` as the list
  // takes them — a type's file is an `asset_type.uuid` filter, a driver's a
  // `responsible_driver.uuid` one.
  inventory_assets: "inventory_assets",
  // One asset's stints (BAC-521): `query.params = { asset_uuid }` — the job
  // fails without it.
  inventory_asset_history: "inventory_asset_history",
  // Office employees (BAC-533). `employees` and `employee_contracts` take the
  // list's `filters` / `search`; a sort of `employees` goes in
  // `query.params.sort`. (The backend also renders `employee_pay`, one month
  // across everyone; the screen that asked for it — the Month view of
  // Employees payable — is gone, so it has no key here.)
  employees: "employees",
  employee_contracts: "employee_contracts",
  // Employee pay over months: the report takes `start_month`, `end_month`
  // (+ `pay_type`, `search`), the detail also `user_uuid` (+ `company_uuid`
  // under several companies) — all under `query.params`.
  employee_salary_report: "employee_salary_report",
  employee_salary_detail: "employee_salary_detail",
  // Driver salary report (`start_date`, `end_date` under `query.params`) and
  // one driver's statements in the range (+ `driver_uuid`). The payout grid
  // has no export: its columns change with the dates.
  salary_report: "salary_report",
  salary_payout: "salary_payout",
} as const;

export type ExportTableKey = (typeof EXPORT_TABLE_KEYS)[keyof typeof EXPORT_TABLE_KEYS];
