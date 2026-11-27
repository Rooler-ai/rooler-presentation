import { z } from "zod";

/**
 * Editing one invoice line (`PATCH /accounting/ar/invoices/{uuid}`).
 *
 * Every field is optional on the wire — the request carries only what the user
 * actually changed — so the form keeps money as decimal strings (never floats,
 * same rule as the payment form) and treats an emptied field as "clear it".
 */
const optionalMoneyField = z
  .string()
  .trim()
  .regex(/^(\d+(\.\d{1,2})?)?$/, "Use digits only, optional cents (up to 2 decimals)");

/** `yyyy-MM-dd` from `DateField`, or empty for "no date". */
const optionalDateField = z
  .string()
  .trim()
  .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Use a valid date");

export const arInvoiceLineEditFormSchema = z.object({
  loadInvoiceStatus: z.string().trim(),
  invoiceAmount: optionalMoneyField,
  advanceAmount: optionalMoneyField,
  reserveAmount: optionalMoneyField,
  fundedAt: optionalDateField,
  reserveReleasedAt: optionalDateField,
  /** Tri-state like every other yes/no edit field: "" is "leave it unset". */
  isRecourse: z.enum(["", "yes", "no"]),
});

export type ArInvoiceLineEditFormValues = z.infer<typeof arInvoiceLineEditFormSchema>;
