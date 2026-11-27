import { z } from "zod";

import type {
  EmployeeRecurringChargeCreate,
  EmployeeRecurringChargeUpdate,
} from "@/shared/api/generated/models";
import { companyUuidSchema } from "@/shared/tenancy";

import type { EmployeeRecurringChargeRow } from "../model/employee-recurring-charge";
import { isChargeMonth } from "./month";

/** The API's limit on a recurring charge's notes. */
export const RECURRING_CHARGE_NOTES_MAX_LENGTH = 5000;

/** Positive — a recurring charge is always taken off pay. */
const amountField = z
  .string()
  .trim()
  .min(1, "Enter an amount")
  .regex(/^\d+(\.\d{1,2})?$/, "Use digits only, optional cents (up to 2 decimals)")
  .refine((s) => Number(s) > 0, "Amount must be greater than 0");

const fields = {
  /**
   * The company the charge is raised in (`EmployeeRecurringChargeCreate.company_uuid`):
   * a member belongs to the organization, so under several selected companies
   * nothing else names one. Optional here because the form also edits, which
   * never moves a charge; the dialog requires it on create.
   */
  company_uuid: companyUuidSchema(false),
  /** Create-only: the person and the company identify the charge. */
  user_uuid: z.string(),
  description: z
    .string()
    .trim()
    .min(1, "Enter a description")
    .max(255, "Keep it under 255 characters"),
  amount: amountField,
  /** `YYYY-MM`. Create-only — PATCH does not take it. */
  start_month: z.string(),
  /** `YYYY-MM`, or `""` for a charge with no end. */
  end_month: z.string().refine((s) => s === "" || isChargeMonth(s), "Use a valid month (MM/YY)"),
  notes: z
    .string()
    .trim()
    .max(
      RECURRING_CHARGE_NOTES_MAX_LENGTH,
      `${RECURRING_CHARGE_NOTES_MAX_LENGTH} characters at most`,
    ),
};

const endNotBeforeStart = (
  values: { start_month: string; end_month: string },
  ctx: z.RefinementCtx,
) => {
  // `YYYY-MM` strings order the same way the months do.
  if (
    isChargeMonth(values.start_month) &&
    isChargeMonth(values.end_month) &&
    values.end_month < values.start_month
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["end_month"],
      message: "End month can't be before the start month",
    });
  }
};

/** A new charge: who, how much and from which month. */
export const employeeRecurringChargeCreateFormSchema = z
  .object({
    ...fields,
    user_uuid: z.string().min(1, "Select an employee"),
    start_month: z
      .string()
      .min(1, "Enter the start month")
      .refine(isChargeMonth, "Use a valid month (MM/YY)"),
  })
  .superRefine(endNotBeforeStart);

/**
 * An existing charge: only what PATCH takes is checked. The person and the
 * start month are shown, never sent — a charge whose person is gone can still
 * be edited.
 */
export const employeeRecurringChargeEditFormSchema = z
  .object(fields)
  .superRefine(endNotBeforeStart);

export type EmployeeRecurringChargeFormValues = z.infer<
  typeof employeeRecurringChargeCreateFormSchema
>;

export const emptyEmployeeRecurringChargeFormValues = (
  startMonth = "",
): EmployeeRecurringChargeFormValues => ({
  company_uuid: "",
  user_uuid: "",
  description: "",
  amount: "",
  start_month: startMonth,
  end_month: "",
  notes: "",
});

export const employeeRecurringChargeRowToFormValues = (
  row: EmployeeRecurringChargeRow,
): EmployeeRecurringChargeFormValues => ({
  company_uuid: row.company.uuid,
  user_uuid: row.employee_uuid ?? "",
  description: row.description,
  amount: row.amount?.trim() ?? "",
  start_month: row.start_month,
  end_month: row.end_month ?? "",
  notes: row.notes ?? "",
});

/** `company_uuid` is added by the dialog (`withCompanyUuid`) — only when the write needs one. */
export const employeeRecurringChargeFormValuesToCreate = (
  values: EmployeeRecurringChargeFormValues,
): EmployeeRecurringChargeCreate => ({
  user_uuid: values.user_uuid,
  description: values.description.trim(),
  amount: values.amount.trim(),
  start_month: values.start_month,
  // Omitted for a charge with no end.
  ...(values.end_month ? { end_month: values.end_month } : {}),
  notes: values.notes.trim() || null,
});

/**
 * Only what PATCH takes. `end_month: null` clears the end; `is_active` is the
 * row's own Activate / Deactivate action, not a form field.
 */
export const employeeRecurringChargeFormValuesToUpdate = (
  values: EmployeeRecurringChargeFormValues,
): EmployeeRecurringChargeUpdate => ({
  description: values.description.trim(),
  amount: values.amount.trim(),
  end_month: values.end_month || null,
  notes: values.notes.trim() || null,
});
