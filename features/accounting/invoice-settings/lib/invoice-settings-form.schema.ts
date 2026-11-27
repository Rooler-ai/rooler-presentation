"use client";

import { z } from "zod";

import type {
  InvoiceSettingsUpdate,
  AppDbModelsAccountingSettingsInvoiceSettingsPaymentType as PaymentType,
} from "@/shared/api/generated/models";

export const REQUIRED_DOC_SLUGS = ["rate_confirmation", "pod", "bol", "invoice"] as const;
export type RequiredDocSlug = (typeof REQUIRED_DOC_SLUGS)[number];

export const PAYMENT_TYPE_DRAFT_VALUES = ["unset", "factoring", "direct_billing"] as const;
export type PaymentTypeDraft = (typeof PAYMENT_TYPE_DRAFT_VALUES)[number];

const termsStringToNumber = (value: string): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  return n;
};

export const invoiceSettingsFormSchema = z.object({
  payment_type: z.enum(PAYMENT_TYPE_DRAFT_VALUES),
  terms: z
    .string()
    .max(10)
    .transform((v) => v.trim())
    .refine((v) => v === "" || Number.isFinite(Number(v)), "Invalid number")
    .refine((v) => v === "" || Number(v) >= 0, "Must be ≥ 0"),
  required_docs: z.array(z.enum(REQUIRED_DOC_SLUGS)),
  terms_statement: z
    .string()
    .max(2000)
    .transform((v) => v.trim()),
});

export type InvoiceSettingsFormValues = z.infer<typeof invoiceSettingsFormSchema>;

export const invoiceSettingsToFormValues = (
  row: {
    payment_type?: PaymentType | null;
    terms?: number | null;
    required_docs?: string[] | null;
    terms_statement?: string | null;
  } | null,
): InvoiceSettingsFormValues => {
  const requiredDocsAllowed = new Set<string>(REQUIRED_DOC_SLUGS);
  const safeDocs = row?.required_docs?.filter((d) => requiredDocsAllowed.has(d)) ?? [];

  const payment: PaymentTypeDraft =
    row?.payment_type === "factoring"
      ? "factoring"
      : row?.payment_type === "direct_billing"
        ? "direct_billing"
        : "unset";

  return {
    payment_type: payment,
    terms: row?.terms !== null && row?.terms !== undefined ? String(row.terms) : "",
    required_docs: safeDocs as RequiredDocSlug[],
    terms_statement: row?.terms_statement ?? "",
  };
};

export const invoiceSettingsFormValuesToUpsert = (
  values: InvoiceSettingsFormValues,
): InvoiceSettingsUpdate => {
  const payment_type: PaymentType | null =
    values.payment_type === "unset" ? null : (values.payment_type as Exclude<PaymentType, null>);

  const terms = termsStringToNumber(values.terms);
  const required_docs = values.required_docs.length ? values.required_docs : null;
  const terms_statement = values.terms_statement ? values.terms_statement : null;

  return {
    payment_type,
    terms,
    required_docs,
    terms_statement,
  };
};
