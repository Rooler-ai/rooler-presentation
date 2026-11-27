/**
 * Accounting — Accounts Payable (driver payroll, AP V2). Public API.
 * Import from `@/features/accounting/ap` only; avoid deep imports.
 *
 * Re-exports each layer barrel with `export *` so a section owner who adds a
 * hook / component / model in their own file gets it on the public surface
 * WITHOUT editing this file — keeping parallel work conflict-free. See
 * `README.md` ("Adding a child-line section").
 */
export * from "./api";
export * from "./model";
export * from "./hooks";
export * from "./lib";
export * from "./ui";
