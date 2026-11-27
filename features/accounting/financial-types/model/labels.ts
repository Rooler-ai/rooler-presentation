import type { FinancialTypeCategory } from "@/shared/api/generated/models";

/**
 * What a financial type is used for. Charge lines draw from `deduction`, pay
 * lines from `pay`, `accessory` covers the accessorial lines, and `balance`
 * names a driver balance account (loan / escrow / advance).
 */
export const FINANCIAL_TYPE_CATEGORY_LABELS: Record<FinancialTypeCategory, string> = {
  deduction: "Deduction",
  pay: "Pay",
  accessory: "Accessory",
  balance: "Balance",
};

export const FINANCIAL_TYPE_CATEGORY_VALUES = Object.keys(
  FINANCIAL_TYPE_CATEGORY_LABELS,
) as FinancialTypeCategory[];

export const FINANCIAL_TYPE_CATEGORY_ACCENTS: Record<FinancialTypeCategory, string> = {
  deduction: "border-rose-500/40 text-rose-700 dark:text-rose-400",
  pay: "border-emerald-500/40 text-emerald-700 dark:text-emerald-400",
  accessory: "border-sky-500/40 text-sky-700 dark:text-sky-400",
  balance: "border-amber-500/40 text-amber-700 dark:text-amber-400",
};
