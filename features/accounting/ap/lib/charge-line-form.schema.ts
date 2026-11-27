import { z } from "zod";

import { optionalQuantitySchema } from "@/shared/schemas";

import type { ChargeLineCreate, ChargeLineUpdate } from "@/shared/api/generated/models";

import type { ChargeLineRow } from "../model/charge-line";

/** Always positive — charges are subtracted from pay (direction lives on the
 * server, not on the sign of the number). */
const amountField = z
  .string()
  .trim()
  .min(1, "Enter an amount")
  .regex(/^\d+(\.\d{1,2})?$/, "Use digits only, optional cents (up to 2 decimals)")
  .refine((s) => Number(s) > 0, "Amount must be greater than 0");

export const chargeLineFormSchema = z.object({
  /** Financial type uuid — replaces the removed `category` enum. */
  financial_type_uuid: z.string().min(1, "Pick a financial type"),
  // Optional to match the API (`ChargeLineCreate/Update.description` is nullable)
  // and pay-line parity — a backend-managed advance/recurring row can carry no
  // description, and editing just its amount must not force inventing one.
  description: z.string().trim().max(255, "Keep it under 255 characters"),
  amount: amountField,
  /** Units the amount covers — the statement shows `qty × rate` when set. */
  quantity: optionalQuantitySchema,
  notes: z.string().trim(),
});

export type ChargeLineFormValues = z.infer<typeof chargeLineFormSchema>;

export const emptyChargeLineFormValues = (): ChargeLineFormValues => ({
  financial_type_uuid: "",
  description: "",
  amount: "",
  quantity: "",
  notes: "",
});

export const chargeLineRowToFormValues = (row: ChargeLineRow): ChargeLineFormValues => ({
  financial_type_uuid: row.financialType?.uuid ?? "",
  description: row.description ?? "",
  amount: row.amount?.trim() ?? "",
  quantity: row.quantity?.trim() ?? "",
  notes: row.notes?.trim() ?? "",
});

/** Build a create payload. `driverUuid` and `driverPayrollLineUuid` come from
 * the dialog's context (the settlement whose section the user is inside). */
export const chargeLineFormValuesToCreate = (
  values: ChargeLineFormValues,
  driverUuid: string,
  driverPayrollLineUuid: string,
): ChargeLineCreate => ({
  driver_uuid: driverUuid,
  driver_payroll_line_uuid: driverPayrollLineUuid,
  financial_type_uuid: values.financial_type_uuid,
  amount: values.amount.trim(),
  quantity: values.quantity.trim() || null,
  description: values.description.trim() || undefined,
  notes: values.notes.trim() || undefined,
});

/** `ChargeLineUpdate` takes the financial type now — a mistyped line is fixable in place. */
export const chargeLineFormValuesToUpdate = (values: ChargeLineFormValues): ChargeLineUpdate => ({
  financial_type_uuid: values.financial_type_uuid,
  amount: values.amount.trim(),
  quantity: values.quantity.trim() || null,
  description: values.description.trim() || null,
  notes: values.notes.trim() || null,
});
