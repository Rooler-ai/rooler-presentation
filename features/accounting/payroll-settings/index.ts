/**
 * Accounting — company payroll settings.
 * Import from `@features/accounting/payroll-settings` only; avoid deep imports.
 */
export { payrollSettingsKeys } from "./api/query-keys";
export { usePayrollSettingsQuery, useSavePayrollSettingsMutation } from "./hooks";
export { PayrollSettingsPage } from "./ui";
