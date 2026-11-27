import { z } from "zod";

import { arDecimalApiStringToCents } from "@/shared/lib/ar-money-amount";

const amountField = z
  .string()
  .trim()
  .min(1, "Enter an amount")
  .regex(/^\d+(\.\d{1,2})?$/, "Use digits only, optional cents (up to 2 decimals)")
  .refine((s) => arDecimalApiStringToCents(s) > 0n, "Amount must be greater than 0");

export const arLoadFeeFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  description: z.string().trim(),
  amount: amountField,
  include_on_invoice: z.boolean(),
});

export type ArLoadFeeFormValues = z.infer<typeof arLoadFeeFormSchema>;

export const emptyArLoadFeeFormValues = (): ArLoadFeeFormValues => ({
  name: "",
  description: "",
  amount: "",
  include_on_invoice: true,
});
