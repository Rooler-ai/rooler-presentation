import { z } from "zod";

import { arDecimalApiStringToCents } from "@/shared/lib/ar-money-amount";
import { toIsoDate } from "@/shared/lib/format";

const amountField = z
  .string()
  .trim()
  .min(1, "Enter an amount")
  .regex(/^\d+(\.\d{1,2})?$/, "Use digits only, optional cents (up to 2 decimals)")
  .refine((s) => arDecimalApiStringToCents(s) > 0n, "Amount must be greater than 0");

export const arLoadPaymentFormSchema = z.object({
  amount: amountField,
  paymentDate: z.string().min(1, "Payment date is required"),
  referenceNumber: z.string().optional(),
  note: z.string().optional(),
});

export type ArLoadPaymentFormValues = z.infer<typeof arLoadPaymentFormSchema>;

export const emptyArLoadPaymentFormValues = (): ArLoadPaymentFormValues => ({
  amount: "",
  // The viewer's own calendar day: through UTC it is already tomorrow on a US evening.
  paymentDate: toIsoDate(new Date()),
  referenceNumber: "",
  note: "",
});
