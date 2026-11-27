import { z } from "zod";

import {
  DEFAULT_COMMISSION_BASIS,
  isCommissionRateType,
  isManualBasis,
  payTypeHasCommission,
  payTypeHasSalary,
} from "@/entities/employee";
import { CommissionRateType, EmployeePayType } from "@/shared/api/generated/models";
import type {
  EmployeeContractCreate,
  EmployeeContractRead,
  EmployeeContractUpdate,
} from "@/shared/api/generated/models";
import { companyUuidSchema } from "@/shared/tenancy";

/** The API's limit on a contract number. */
export const CONTRACT_NUMBER_MAX_LENGTH = 32;

const MONEY = /^\d{1,9}(\.\d{1,2})?$/;
const PERCENT = /^\d{1,3}(\.\d{1,2})?$/;

export const employeeContractFormSchema = z
  .object({
    /**
     * The company the person is paid in (`EmployeeContractCreate.company_uuid`):
     * a member belongs to the organization, so under several selected
     * companies nothing else names one. Optional here because the form also
     * edits, which never moves a contract; the dialog requires it on create.
     */
    company_uuid: companyUuidSchema(false),
    user_uuid: z.string().min(1, "Pick the employee"),
    pay_type: z.nativeEnum(EmployeePayType),
    /** Dollars per month, as typed. */
    fixed_amount: z.string().trim(),
    /**
     * What the commission is counted from — a key of
     * `GET …/employee-contracts/commission-bases` (own loads, the team's
     * loads, hired drivers, or `manual`: typed each month).
     */
    commission_basis: z.string().trim(),
    /** A percent of what the basis adds up to, or a sum per counted item. */
    commission_rate_type: z.nativeEnum(CommissionRateType),
    /** Percent, not a fraction — 2 means 2%. */
    commission_percent: z.string().trim(),
    /** Dollars per counted item (a load, a hired driver), as typed. */
    commission_unit_amount: z.string().trim(),
    start_date: z.string().trim().min(1, "Pick the start date"),
    end_date: z.string().trim(),
    contract_number: z
      .string()
      .trim()
      .max(CONTRACT_NUMBER_MAX_LENGTH, `${CONTRACT_NUMBER_MAX_LENGTH} characters at most`),
    notes: z.string().trim().max(1000),
    /** Create only: start the contract at once instead of leaving it pending. */
    activate: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (payTypeHasSalary(values.pay_type)) {
      if (!values.fixed_amount) {
        ctx.addIssue({
          code: "custom",
          path: ["fixed_amount"],
          message: "Enter the monthly amount",
        });
      } else if (!MONEY.test(values.fixed_amount) || Number(values.fixed_amount) <= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["fixed_amount"],
          message: "Enter an amount above zero, like 3000 or 3000.50",
        });
      }
    }
    // A manual commission has no rate: the accountant types it on the pay sheet.
    if (payTypeHasCommission(values.pay_type) && !isManualBasis(values.commission_basis)) {
      if (values.commission_rate_type === CommissionRateType.per_unit) {
        if (!values.commission_unit_amount) {
          ctx.addIssue({
            code: "custom",
            path: ["commission_unit_amount"],
            message: "Enter the amount",
          });
        } else if (
          !MONEY.test(values.commission_unit_amount) ||
          Number(values.commission_unit_amount) <= 0
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["commission_unit_amount"],
            message: "Enter an amount above zero, like 50 or 50.25",
          });
        }
      } else if (!values.commission_percent) {
        ctx.addIssue({
          code: "custom",
          path: ["commission_percent"],
          message: "Enter the commission percent",
        });
      } else if (
        !PERCENT.test(values.commission_percent) ||
        Number(values.commission_percent) <= 0 ||
        Number(values.commission_percent) > 100
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["commission_percent"],
          message: "Enter a percent above 0 and up to 100",
        });
      }
    }
    if (values.start_date && values.end_date && values.end_date < values.start_date) {
      ctx.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "End date can't be earlier than start date",
      });
    }
  });

export type EmployeeContractFormValues = z.infer<typeof employeeContractFormSchema>;

export const emptyEmployeeContractFormValues = (): EmployeeContractFormValues => ({
  company_uuid: "",
  user_uuid: "",
  pay_type: EmployeePayType.fixed,
  fixed_amount: "",
  commission_basis: DEFAULT_COMMISSION_BASIS,
  commission_rate_type: CommissionRateType.percent,
  commission_percent: "",
  commission_unit_amount: "",
  start_date: "",
  end_date: "",
  contract_number: "",
  notes: "",
  activate: true,
});

/** `"3000.00"` → `"3000"`, `"2.50"` → `"2.5"` — what a person would have typed. */
const toTyped = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(parsed) : "";
};

export const employeeContractToFormValues = (
  contract: EmployeeContractRead,
): EmployeeContractFormValues => ({
  company_uuid: contract.company.uuid,
  user_uuid: contract.employee.uuid,
  pay_type: contract.pay_type,
  fixed_amount: toTyped(contract.fixed_amount),
  commission_basis: contract.commission_basis || DEFAULT_COMMISSION_BASIS,
  commission_rate_type: isCommissionRateType(contract.commission_rate_type)
    ? contract.commission_rate_type
    : CommissionRateType.percent,
  commission_percent: toTyped(contract.commission_percent),
  commission_unit_amount: toTyped(contract.commission_unit_amount),
  start_date: contract.start_date ?? "",
  end_date: contract.end_date ?? "",
  contract_number: contract.contract_number ?? "",
  notes: contract.notes ?? "",
  activate: false,
});

/**
 * A pay change is a new contract for the same person and company (an active
 * contract's pay is locked): the old terms as the starting point, a blank
 * period and number, started at once — activating it ends the old one the day
 * before `start`.
 */
export const payChangeFormValues = (
  contract: EmployeeContractRead,
  start: string,
): EmployeeContractFormValues => ({
  ...employeeContractToFormValues(contract),
  start_date: start,
  end_date: "",
  contract_number: "",
  notes: "",
  activate: true,
});

const trimToNull = (value: string): string | null => value.trim() || null;

/**
 * The figures of the chosen type only — the API refuses the others. A fixed
 * contract carries no commission at all; a commission names its basis and
 * exactly one figure: the percent, or the sum per counted item, or neither
 * for a manual one.
 */
const payFields = (values: EmployeeContractFormValues) => {
  const fixed_amount = payTypeHasSalary(values.pay_type) ? values.fixed_amount : null;
  if (!payTypeHasCommission(values.pay_type)) {
    return {
      pay_type: values.pay_type,
      fixed_amount,
      commission_percent: null,
      commission_unit_amount: null,
    };
  }
  const manual = isManualBasis(values.commission_basis);
  const perUnit = !manual && values.commission_rate_type === CommissionRateType.per_unit;
  return {
    pay_type: values.pay_type,
    fixed_amount,
    commission_basis: values.commission_basis || DEFAULT_COMMISSION_BASIS,
    // A manual commission has no rate type of its own; the field is left out.
    ...(manual ? {} : { commission_rate_type: values.commission_rate_type }),
    commission_percent: manual || perUnit ? null : values.commission_percent,
    commission_unit_amount: perUnit ? values.commission_unit_amount : null,
  };
};

export const employeeContractFormValuesToCreate = (
  values: EmployeeContractFormValues,
): EmployeeContractCreate => ({
  user_uuid: values.user_uuid,
  ...payFields(values),
  start_date: values.start_date,
  end_date: trimToNull(values.end_date),
  // Left out, not null: the backend generates the number (EC-000001).
  ...(values.contract_number ? { contract_number: values.contract_number } : {}),
  notes: trimToNull(values.notes),
  activate: values.activate,
});

/**
 * A pending contract takes every field; an active one only its end date,
 * number and notes — sending its (unchanged) pay answers 409 `pay_locked`.
 * The number is sent only when there is one: it is required on the row.
 */
export const employeeContractFormValuesToUpdate = (
  values: EmployeeContractFormValues,
  canEditPay: boolean,
): EmployeeContractUpdate => ({
  ...(canEditPay ? { ...payFields(values), start_date: values.start_date } : {}),
  end_date: trimToNull(values.end_date),
  ...(values.contract_number ? { contract_number: values.contract_number } : {}),
  notes: trimToNull(values.notes),
});
