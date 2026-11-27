import { EmployeePayType } from "@/shared/api/generated/models";
import type { CommissionBasisRead } from "@/shared/api/generated/models";
import { formatMoney, capitalize } from "@/shared/lib/format";

import { describeCommission, type CommissionTerms } from "./commission";

export { formatCommissionPercent } from "./commission";

/** How an office employee is paid — the vocabulary of contracts, the pay sheet and the Employees list. */
export const EMPLOYEE_PAY_TYPE_LABELS: Record<EmployeePayType, string> = {
  [EmployeePayType.fixed]: "Fixed",
  [EmployeePayType.commission]: "Commission",
  [EmployeePayType.hybrid]: "Hybrid",
};

/** One line under the label where a person picks a type. */
export const EMPLOYEE_PAY_TYPE_HINTS: Record<EmployeePayType, string> = {
  [EmployeePayType.fixed]: "A monthly amount",
  [EmployeePayType.commission]: "A commission only — from loads, from hires, or typed each month",
  [EmployeePayType.hybrid]: "A monthly amount plus a commission",
};

export const EMPLOYEE_PAY_TYPES: readonly EmployeePayType[] = [
  EmployeePayType.fixed,
  EmployeePayType.commission,
  EmployeePayType.hybrid,
];

const KNOWN = new Set<string>(EMPLOYEE_PAY_TYPES);

export const isEmployeePayType = (value: unknown): value is EmployeePayType =>
  typeof value === "string" && KNOWN.has(value);

/** A type the client does not know yet reads as its own word, never as a blank. */
export const employeePayTypeLabel = (value: string | null | undefined): string => {
  if (!value) return "—";
  if (isEmployeePayType(value)) return EMPLOYEE_PAY_TYPE_LABELS[value];
  return value.charAt(0).toUpperCase() + value.slice(1).replaceAll("_", " ");
};

/** A fixed amount belongs to fixed and hybrid pay; a commission percent to commission and hybrid. */
export const payTypeHasSalary = (payType: string | null | undefined): boolean =>
  payType === EmployeePayType.fixed || payType === EmployeePayType.hybrid;

export const payTypeHasCommission = (payType: string | null | undefined): boolean =>
  payType === EmployeePayType.commission || payType === EmployeePayType.hybrid;

/**
 * The pay terms of a contract in one phrase: "$3,000.00 / mo", "2% of loads the
 * person dispatched", "$3,000.00 / mo + $300.00 per hired driver". A figure the
 * type does not use is left out even when the row carries one. `bases` (the
 * backend's list of commission bases) names what the commission is counted
 * from; without it the phrase stays generic.
 */
export const describeEmployeePay = (
  terms: CommissionTerms & {
    pay_type: string;
    fixed_amount?: string | number | null;
  },
  bases?: readonly CommissionBasisRead[] | null,
): string => {
  const parts: string[] = [];
  if (payTypeHasSalary(terms.pay_type) && terms.fixed_amount != null && terms.fixed_amount !== "") {
    parts.push(`${formatMoney(terms.fixed_amount)} / mo`);
  }
  if (payTypeHasCommission(terms.pay_type)) {
    const commission = describeCommission(terms, bases);
    if (commission) parts.push(commission);
  }
  if (!parts.length) return "—";
  const phrase = parts.join(" + ");
  // "Commission typed each month" when the commission stands alone.
  return capitalize(phrase);
};
