/**
 * Accounting — company invoice settings (one record per company: `GET`/`PUT`).
 * Import from `@features/accounting/invoice-settings` only; avoid deep imports.
 */
export { invoiceSettingsKeys } from "./api/query-keys";
export { useInvoiceSettingsQuery, useSaveInvoiceSettingsMutation } from "./hooks";
export { InvoiceSettingsSection } from "./ui";
