import { z } from "zod";

const optionalTrimmed = z
  .string()
  .optional()
  .transform((s) => (s ?? "").trim());

const signedDecimal = (msg: string) =>
  z
    .string()
    .trim()
    .regex(/^-?\d*\.?\d+$/, msg);

const positiveDecimal = (msg: string) =>
  z
    .string()
    .trim()
    .regex(/^\d*\.?\d+$/, msg);

const optionalDecimal = optionalTrimmed.refine((s) => s === "" || /^\d*\.?\d+$/.test(s), {
  message: "Must be a number",
});

const optionalDateString = optionalTrimmed; // ISO yyyy-mm-dd from the date picker

// ── Bill batch (edit header, draft-only) ────────────────────────────────────────
export const billsBatchEditFormSchema = z.object({
  bill_date: optionalDateString,
  period_start: optionalDateString,
  period_end: optionalDateString,
  notes: optionalTrimmed,
});
export type BillsBatchEditFormValues = z.infer<typeof billsBatchEditFormSchema>;

// ── Bill (create) ─────────────────────────────────────────────────────────────
// A manual bill is for whatever a vendor's generation can't reach (a shop, a
// factoring company, an owner-operator generation missed) — so it always
// names its own vendor, unlike a generated bill which inherits it from
// `POST /batches`'s `vendor_uuids`. Period dates are optional to match the
// model: a one-off invoice isn't a "period" document.
export const billCreateFormSchema = z.object({
  vendor_uuid: z.string().trim().min(1, "Vendor is required"),
  bill_type: z.string().trim().min(1, "Type is required"),
  bill_date: z.string().trim().min(1, "Bill date is required"),
  period_start: optionalDateString,
  period_end: optionalDateString,
  description: optionalTrimmed,
  notes: optionalTrimmed,
});
export type BillCreateFormValues = z.infer<typeof billCreateFormSchema>;

// ── Bill (edit header, draft-only) ──────────────────────────────────────────
// Same shape minus `vendor_uuid` — `BillUpdate` has no such field; the vendor
// is set once at creation and isn't editable after.
export const billEditFormSchema = billCreateFormSchema.omit({ vendor_uuid: true });
export type BillEditFormValues = z.infer<typeof billEditFormSchema>;

// ── Bill line item ────────────────────────────────────────────────────────────
export const billLineItemFormSchema = z.object({
  nature: z.string().trim().min(1, "Nature is required").max(100),
  // Signed: positive = vendor charges company; negative = company charges vendor.
  amount: signedDecimal("Enter a valid amount (negatives allowed)"),
  quantity: optionalDecimal,
  category_tag: optionalTrimmed,
  // Optional catalogue type (category `pay`) — for grouping/filtering, doesn't
  // replace `nature`'s free-text label.
  financial_type_uuid: optionalTrimmed,
  note: optionalTrimmed,
});
export type BillLineItemFormValues = z.infer<typeof billLineItemFormSchema>;

// ── Bill deduction ────────────────────────────────────────────────────────────
export const billDeductionFormSchema = z.object({
  deduction_type: z.string().trim().min(1, "Deduction type is required").max(100),
  // Always positive; subtracted from the bill total.
  amount: positiveDecimal("Enter a valid positive amount"),
  quantity: optionalDecimal,
  // Optional catalogue type (category `deduction`) — same relationship to
  // `deduction_type` as above.
  financial_type_uuid: optionalTrimmed,
  description: optionalTrimmed,
});
export type BillDeductionFormValues = z.infer<typeof billDeductionFormSchema>;

// ── Bill statement link ───────────────────────────────────────────────────────
export const billStatementLinkFormSchema = z.object({
  driver_payroll_line_uuid: z.string().trim().min(1, "Driver payroll line UUID is required"),
});
export type BillStatementLinkFormValues = z.infer<typeof billStatementLinkFormSchema>;
