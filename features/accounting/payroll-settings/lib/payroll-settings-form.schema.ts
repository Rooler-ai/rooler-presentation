"use client";

import { z } from "zod";

import { WeekDay } from "@/shared/api/generated/models";
import type { PayrollSettingsRead, PayrollSettingsUpdate } from "@/shared/api/generated/models";

/** Week start day options, in display order. */
export const WEEK_DAY_VALUES = [
  WeekDay.MONDAY,
  WeekDay.TUESDAY,
  WeekDay.WEDNESDAY,
  WeekDay.THURSDAY,
  WeekDay.FRIDAY,
  WeekDay.SATURDAY,
  WeekDay.SUNDAY,
] as const;

export const WEEK_DAY_LABELS: Record<WeekDay, string> = {
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
};

export const payrollSettingsFormSchema = z.object({
  week_start_day: z.enum(WEEK_DAY_VALUES),
  // Kept as a string in the form (digits-only on input) and parsed on submit.
  default_hold_weeks: z
    .string()
    .max(10)
    .transform((v) => v.trim())
    .refine((v) => v === "" || Number.isInteger(Number(v)), "Whole number")
    .refine((v) => v === "" || Number(v) >= 0, "Must be ≥ 0"),
  auto_send_mobile: z.boolean(),
  auto_send_email: z.boolean(),
  auto_send_telegram: z.boolean(),
  /**
   * The day of the month office employees are paid for the month before
   * (`employee_pay_day`). Empty = no pay day: the pay sheet's lines then have
   * no due date and are never overdue.
   */
  employee_pay_day: z
    .string()
    .max(2)
    .transform((v) => v.trim())
    .refine(
      (v) => v === "" || (Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 31),
      "A day from 1 to 31",
    ),
});

export type PayrollSettingsFormValues = z.infer<typeof payrollSettingsFormSchema>;

/** Defaults for a company with no payroll settings yet (mirror backend model defaults). */
const DEFAULT_FORM_VALUES: PayrollSettingsFormValues = {
  week_start_day: WeekDay.MONDAY,
  default_hold_weeks: "0",
  auto_send_mobile: true,
  auto_send_email: true,
  auto_send_telegram: true,
  employee_pay_day: "",
};

export const payrollSettingsToFormValues = (
  row: PayrollSettingsRead | null,
): PayrollSettingsFormValues => {
  if (!row) return { ...DEFAULT_FORM_VALUES };

  return {
    week_start_day: row.week_start_day ?? WeekDay.MONDAY,
    default_hold_weeks:
      row.default_hold_weeks !== null && row.default_hold_weeks !== undefined
        ? String(row.default_hold_weeks)
        : "0",
    auto_send_mobile: row.auto_send_mobile,
    auto_send_email: row.auto_send_email,
    auto_send_telegram: row.auto_send_telegram,
    employee_pay_day:
      row.employee_pay_day !== null && row.employee_pay_day !== undefined
        ? String(row.employee_pay_day)
        : "",
  };
};

/**
 * Map form values to the API payload. Create and Update share the same shape,
 * so one mapper feeds both POST and PATCH — no duplicated write logic.
 */
export const payrollSettingsFormValuesToPayload = (
  values: PayrollSettingsFormValues,
): PayrollSettingsUpdate => {
  const trimmed = values.default_hold_weeks.trim();

  return {
    week_start_day: values.week_start_day,
    default_hold_weeks: trimmed === "" ? null : Number(trimmed),
    auto_send_mobile: values.auto_send_mobile,
    auto_send_email: values.auto_send_email,
    auto_send_telegram: values.auto_send_telegram,
    employee_pay_day:
      values.employee_pay_day.trim() === "" ? null : Number(values.employee_pay_day),
  };
};
