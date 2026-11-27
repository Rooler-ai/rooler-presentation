/**
 * Accounting — Recurring deductions (AP V2 deduction templates per driver).
 * Import from `@/features/accounting/recurring-charges` only.
 *
 * Layer barrels use `export *`, so the section owner adds hooks/ui in their own
 * files without editing this public index.
 */
export * from "./api";
export * from "./model";
export * from "./hooks";
export * from "./lib";
export * from "./ui";
