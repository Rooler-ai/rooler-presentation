import { z } from "zod";

import { optionalQuantitySchema } from "@/shared/schemas";

import type { PayLineCreate, PayLineUpdate } from "@/shared/api/generated/models";

import type { PayLineRow } from "../model/pay-line";

/** Always positive — pay lines add to gross (direction lives on the server,
 * not on the sign of the number). Negative money is now a charge line. */
const amountField = z
  .string()
  .trim()
  .min(1, "Enter an amount")
  .regex(/^\d+(\.\d{1,2})?$/, "Use digits only, optional cents (up to 2 decimals)")
  .refine((s) => Number(s) > 0, "Amount must be greater than 0");

export const payLineFormSchema = z.object({
  /** Financial type uuid — replaces the removed `category` enum. */
  financial_type_uuid: z.string().min(1, "Pick a financial type"),
  amount: amountField,
  /** Units the amount covers — the statement shows `qty × rate` when set. */
  quantity: optionalQuantitySchema,
  description: z.string().trim(),
});

export type PayLineFormValues = z.infer<typeof payLineFormSchema>;

export const emptyPayLineFormValues = (): PayLineFormValues => ({
  financial_type_uuid: "",
  amount: "",
  quantity: "",
  description: "",
});

export const payLineRowToFormValues = (row: PayLineRow): PayLineFormValues => ({
  financial_type_uuid: row.financialType?.uuid ?? "",
  amount: row.amount?.trim() ?? "",
  quantity: row.quantity?.trim() ?? "",
  description: row.description?.trim() ?? "",
});

export const payLineFormValuesToCreate = (
  values: PayLineFormValues,
  driverUuid: string,
  driverPayrollLineUuid: string,
): PayLineCreate => ({
  driver_uuid: driverUuid,
  driver_payroll_line_uuid: driverPayrollLineUuid,
  financial_type_uuid: values.financial_type_uuid,
  amount: values.amount.trim(),
  quantity: values.quantity.trim() || null,
  description: values.description.trim() || undefined,
});

/** `PayLineUpdate` takes the financial type now — a mistyped line is fixable in place. */
export const payLineFormValuesToUpdate = (values: PayLineFormValues): PayLineUpdate => ({
  financial_type_uuid: values.financial_type_uuid,
  amount: values.amount.trim(),
  quantity: values.quantity.trim() || null,
  description: values.description.trim() || null,
});
