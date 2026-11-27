/**
 * Notes domain types — narrowed unions over the API's generic `owner_type` string.
 */
export type NoteOwnerType =
  | "loads"
  | "drivers"
  | "trucks"
  | "trailers"
  | "brokers"
  | "claims"
  | "inspections"
  | "transactions"
  | "work_orders"
  | "candidates"
  | "ar_batches"
  | "fuel_cards"
  | "driver_payroll_lines"
  // An office employee's statement on a pay run, keyed by the statement uuid
  // (`EmployeePayLine.uuid`; BAC-547, 2026-11-23). Read with
  // `employee_pay:read`, written with `employee_pay:update` on top of `note:*`.
  | "employee_pay_statements"
  | "bills"
  // A dispatcher (an organization member), keyed by the member's USER uuid
  // (BAC-516, 2026-11-06): org-level, read with `dispatcher:read`;
  // `NoteRead.owner` is null for this owner — `owner_uuid` is the key.
  | "dispatchers"
  // The notes API types `owner_type` as a free string, so the spec can't say
  // whether vendors are registered; the vendor detail rail (Figma 4065:89325)
  // is the first caller. `NotesPanel` renders a rejected fetch inline.
  | "vendors"
  | "compliance_items";
