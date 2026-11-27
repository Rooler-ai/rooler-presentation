import { z } from "zod";

import { payTypeHasCommission, payTypeHasSalary } from "@/entities/employee";
import type { EmployeePayLine, EmployeePaySave } from "@/shared/api/generated/models";

const MONEY = /^\d{1,9}(\.\d{1,2})?$/;
const DAYS = /^\d{1,2}(\.\d)?$/;

const money = (message: string) =>
  z
    .string()
    .trim()
    .refine((value) => MONEY.test(value), message);

/**
 * The editable figures of a month line, as typed. No bonus: it is the sum of
 * the line's extra pay lines, added and removed one by one (BAC-547 Part 7).
 */
export const employeePayLineFormSchema = z.object({
  salary_amount: money("Enter an amount like 3000 or 3000.50"),
  /** Empty = the calculated commission; a figure overrides it. */
  commission_amount: z
    .string()
    .trim()
    .refine((value) => value === "" || MONEY.test(value), "Enter an amount like 800 or 800.50"),
  absent_days: z
    .string()
    .trim()
    .refine(
      (value) => DAYS.test(value) && Number(value) <= 31,
      "Enter days from 0 to 31, one decimal at most",
    ),
  note: z.string().max(5000, "Keep the note under 5,000 characters"),
});

export type EmployeePayLineFormValues = z.infer<typeof employeePayLineFormSchema>;

/** `"3000.00"` → `"3000"`, `"0.50"` → `"0.5"` — what a person would have typed. */
const typed = (value: string | null | undefined): string => {
  const parsed = Number(value ?? "");
  return value != null && value !== "" && Number.isFinite(parsed) ? String(parsed) : "0";
};

export const lineToFormValues = (line: EmployeePayLine): EmployeePayLineFormValues => ({
  salary_amount: typed(line.salary_amount),
  // A calculated commission is not a typed one: the field stays empty and shows
  // the calculated figure as its placeholder.
  commission_amount: line.commission_overridden ? typed(line.commission_amount) : "",
  absent_days: typed(line.absent_days),
  note: line.note ?? "",
});

const sameNumber = (a: string, b: string | null | undefined): boolean =>
  Number(a) === Number(b ?? "");

/**
 * Only what changed (the endpoint takes a partial body and answers 422 on a
 * figure the pay type does not have): no salary on a commission line, no
 * commission on a fixed one. Clearing a typed commission sends `null`, which
 * returns the line to the calculated figure. Nothing changed → `null`.
 */
export const lineFormValuesToSave = (
  values: EmployeePayLineFormValues,
  line: EmployeePayLine,
): EmployeePaySave | null => {
  const body: EmployeePaySave = {};

  if (payTypeHasSalary(line.pay_type) && !sameNumber(values.salary_amount, line.salary_amount)) {
    body.salary_amount = values.salary_amount;
  }
  if (payTypeHasCommission(line.pay_type)) {
    if (values.commission_amount === "") {
      if (line.commission_overridden) body.commission_amount = null;
    } else if (
      !line.commission_overridden ||
      !sameNumber(values.commission_amount, line.commission_amount)
    ) {
      body.commission_amount = values.commission_amount;
    }
  }
  if (!sameNumber(values.absent_days, line.absent_days)) body.absent_days = values.absent_days;
  const note = values.note.trim();
  if (note !== (line.note ?? "").trim()) body.note = note || null;

  return Object.keys(body).length ? body : null;
};

/** An extra pay line: what it is for and how much (`1–255` characters, above zero). */
export const payExtraFormSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Say what this pay is for")
    .max(255, "Keep it under 255 characters"),
  amount: z
    .string()
    .trim()
    .refine((value) => MONEY.test(value) && Number(value) > 0, "Enter an amount above zero"),
});
export type PayExtraFormValues = z.infer<typeof payExtraFormSchema>;

/** A dated advance: money handed over before the month is closed. */
export const advanceFormSchema = z.object({
  paid_on: z.string().min(1, "Pick the day the money left"),
  amount: z
    .string()
    .trim()
    .refine((value) => MONEY.test(value) && Number(value) > 0, "Enter an amount above zero"),
  note: z.string().trim().max(1000, "Keep the note under 1,000 characters"),
});
export type AdvanceFormValues = z.infer<typeof advanceFormSchema>;

/** A charge: money taken off the month, with its reason. */
export const chargeFormSchema = z.object({
  amount: z
    .string()
    .trim()
    .refine((value) => MONEY.test(value) && Number(value) > 0, "Enter an amount above zero"),
  reason: z
    .string()
    .trim()
    .min(1, "Say what the charge is for")
    .max(255, "Keep it under 255 characters"),
  /** A balance of the person's the charge pays toward; "" = an ordinary charge. */
  balance_uuid: z.string(),
});
export type ChargeFormValues = z.infer<typeof chargeFormSchema>;

/**
 * What a balance still has room for: what is owed less the installments
 * already on unsettled statements (`remaining_after_pending`). A charge toward
 * the balance for more than that is refused (`422 over_balance`).
 */
export const balanceRoom = (balance: { remaining_after_pending: string }): number => {
  const room = Number(balance.remaining_after_pending);
  return Number.isFinite(room) ? Math.max(room, 0) : 0;
};

/** A balance a charge can still be put toward — one with nothing left is not offered. */
export const balanceTakesCharge = (balance: { remaining_after_pending: string }): boolean =>
  balanceRoom(balance) > 0;

/** True when a typed amount is more than the balance has room for. */
export const chargeExceedsBalance = (
  amount: string,
  balance: { remaining_after_pending: string },
): boolean => Number.isFinite(Number(amount)) && Number(amount) > balanceRoom(balance);
