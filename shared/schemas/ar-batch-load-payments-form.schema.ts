import { z } from "zod";

import { arDecimalApiStringToCents } from "@/shared/lib/ar-money-amount";

export { sanitizeArPaidAmountInput } from "@/shared/lib/ar-money-amount";

const paidAmountField = z
  .string()
  .trim()
  .min(1, "Enter an amount")
  .regex(/^\d+(\.\d{1,2})?$/, "Use digits only, optional cents (up to 2 decimals)")
  .refine((s) => arDecimalApiStringToCents(s) > 0n, "Amount must be greater than 0");

export const arBatchLoadPaymentRowSchema = z.object({
  loadUuid: z.string().min(1, "Load is required"),
  paymentDate: z.string().min(1, "Payment date is required"),
  referenceNumber: z.string().optional(),
  amount: paidAmountField,
});

export const arBatchLoadPaymentsFormSchema = z.object({
  payments: z
    .array(arBatchLoadPaymentRowSchema)
    .min(1, "Select at least one load to register payment"),
});

export type ArBatchLoadPaymentsFormValues = z.infer<
  typeof arBatchLoadPaymentsFormSchema
>;
