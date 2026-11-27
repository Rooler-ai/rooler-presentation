import { z } from "zod";

import type { EmployeeBalanceCreate, EmployeeBalanceUpdate } from "@/shared/api/generated/models";
import { companyUuidSchema } from "@/shared/tenancy";

import { isBalanceMonth } from "./month";

const MONEY_RE = /^\d{1,12}(\.\d{1,2})?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The words of the backend's `422 installment_too_large`, said before the request. */
export const INSTALLMENT_TOO_LARGE_MESSAGE = "Can't be more than the amount";

/** A required, strictly positive money string (up to 2 decimals), kept trimmed. */
const requiredPositiveMoney = (requiredMessage: string) =>
  z
    .string()
    .trim()
    .min(1, requiredMessage)
    .refine((s) => s === "" || MONEY_RE.test(s), { message: "Invalid amount" })
    .refine((s) => s === "" || !MONEY_RE.test(s) || Number(s) > 0, { message: "Must be > 0" });

const description = z
  .string()
  .trim()
  .min(1, "Description is required")
  .max(255, "255 characters at most");

/** The API's limit on a balance's notes. */
export const BALANCE_NOTES_MAX_LENGTH = 5000;

const notes = z
  .string()
  .trim()
  .max(BALANCE_NOTES_MAX_LENGTH, `${BALANCE_NOTES_MAX_LENGTH} characters at most`);

export const employeeBalanceCreateFormSchema = z
  .object({
    user_uuid: z.string().trim().min(1, "Select an employee"),
    /** The company whose books carry the balance — asked only under several companies. */
    company_uuid: companyUuidSchema(false),
    description,
    /** What the person owes. */
    amount: requiredPositiveMoney("Amount is required"),
    /** What comes off each month's statement. */
    installment_amount: requiredPositiveMoney("Installment amount is required"),
    /** The day the debt began; dates the ledger entry when `paid_out`. */
    opened_on: z.string().regex(DATE_RE, "Opened on is required"),
    /** `YYYY-MM`, or empty for the month of `opened_on`. */
    first_month: z
      .string()
      .trim()
      .refine((s) => s === "" || isBalanceMonth(s), { message: "Use the YYYY-MM format" }),
    /** True = the company handed the money over (one ledger entry); false = a debt nothing was paid for. */
    paid_out: z.boolean(),
    notes,
  })
  .superRefine((values, ctx) => {
    if (!MONEY_RE.test(values.amount) || !MONEY_RE.test(values.installment_amount)) return;
    if (Number(values.installment_amount) <= Number(values.amount)) return;
    ctx.addIssue({
      code: "custom",
      path: ["installment_amount"],
      message: INSTALLMENT_TOO_LARGE_MESSAGE,
    });
  });

export type EmployeeBalanceCreateFormValues = z.infer<typeof employeeBalanceCreateFormSchema>;

export const emptyEmployeeBalanceCreateFormValues = (
  openedOn: string,
): EmployeeBalanceCreateFormValues => ({
  user_uuid: "",
  company_uuid: "",
  description: "",
  amount: "",
  installment_amount: "",
  opened_on: openedOn,
  first_month: "",
  // A loan or an advance — money handed over — is the common case.
  paid_out: true,
  notes: "",
});

/**
 * The request body without the company (the dialog adds it through
 * `withCompanyUuid`). Empty optional fields are left out, so the backend's
 * defaults apply: `first_month` = the month of `opened_on`.
 */
export const employeeBalanceFormValuesToCreate = (
  values: EmployeeBalanceCreateFormValues,
): EmployeeBalanceCreate => ({
  user_uuid: values.user_uuid,
  description: values.description,
  amount: values.amount,
  installment_amount: values.installment_amount,
  opened_on: values.opened_on,
  paid_out: values.paid_out,
  ...(values.first_month ? { first_month: values.first_month } : {}),
  ...(values.notes ? { notes: values.notes } : {}),
});

/**
 * Edit: the description, the notes and the installment — the amount, the
 * person and the dates are fixed at creation. `amount` is the sum the balance
 * was opened for: the installment cannot be larger (as at creation).
 */
export const employeeBalanceUpdateFormSchema = (amount?: string | number | null) =>
  z
    .object({
      description,
      installment_amount: requiredPositiveMoney("Installment amount is required"),
      notes,
    })
    .superRefine((values, ctx) => {
      const limit = Number(amount);
      if (amount === null || amount === undefined || amount === "" || !Number.isFinite(limit)) {
        return;
      }
      if (!MONEY_RE.test(values.installment_amount)) return;
      if (Number(values.installment_amount) <= limit) return;
      ctx.addIssue({
        code: "custom",
        path: ["installment_amount"],
        message: INSTALLMENT_TOO_LARGE_MESSAGE,
      });
    });

export type EmployeeBalanceUpdateFormValues = z.infer<
  ReturnType<typeof employeeBalanceUpdateFormSchema>
>;

export const employeeBalanceFormValuesToUpdate = (
  values: EmployeeBalanceUpdateFormValues,
): EmployeeBalanceUpdate => ({
  description: values.description,
  installment_amount: values.installment_amount,
  notes: values.notes || null,
});
