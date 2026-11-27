"use client";

import { z } from "zod";

import { ManualTransactionCreateDirection } from "@/shared/api/generated/models";
import type { ManualTransactionCreate } from "@/shared/api/generated/models";

/** Money directions in the order they appear in the radio group. */
export const DIRECTION_VALUES = [
  ManualTransactionCreateDirection.in,
  ManualTransactionCreateDirection.out,
] as const;

export const DIRECTION_LABELS: Record<ManualTransactionCreateDirection, string> = {
  in: "Income",
  out: "Expense",
};

const isDirection = (value: string): value is ManualTransactionCreateDirection =>
  (DIRECTION_VALUES as readonly string[]).includes(value);

const isPositiveNumber = (value: string) => Number.isFinite(Number(value)) && Number(value) > 0;

export const transactionFormSchema = z
  .object({
    // `YYYY-MM-DD` produced by the date picker.
    transaction_date: z.string().trim().min(1, "Select a date"),
    // `direction` is kept as a plain string so an empty draft is representable;
    // `superRefine` enforces a valid selection.
    direction: z.string(),
    amount: z
      .string()
      .trim()
      .min(1, "Enter an amount")
      .refine(isPositiveNumber, "Enter a valid amount greater than 0"),
    category_uuid: z.string().min(1, "Select a category"),
    description: z.string().trim().max(1000, "Use at most 1000 characters"),
    // Attribution (all optional): ties the entry to a unit so it lands in that
    // unit's P&L (per-driver / per-truck analytics) instead of only the
    // company-wide ledger.
    driver_uuid: z.string().nullable(),
    truck_uuid: z.string().nullable(),
    trailer_uuid: z.string().nullable(),
  })
  .superRefine((values, ctx) => {
    if (!isDirection(values.direction)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["direction"],
        message: "Select a direction",
      });
    }
  });

export type TransactionFormValues = z.infer<typeof transactionFormSchema>;

/** Default form values for create mode. */
export const transactionDefaultValues = (): TransactionFormValues => ({
  transaction_date: "",
  direction: "",
  amount: "",
  category_uuid: "",
  description: "",
  driver_uuid: null,
  truck_uuid: null,
  trailer_uuid: null,
});

const trimToNull = (value: string): string | null => {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
};

export const transactionFormValuesToCreate = (
  values: TransactionFormValues,
): ManualTransactionCreate => ({
  transaction_date: values.transaction_date,
  direction: values.direction as ManualTransactionCreateDirection,
  amount: Number(values.amount),
  category_uuid: values.category_uuid,
  description: trimToNull(values.description),
  driver_uuid: values.driver_uuid || null,
  truck_uuid: values.truck_uuid || null,
  trailer_uuid: values.trailer_uuid || null,
});
