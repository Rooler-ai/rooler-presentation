/**
 * Narrow a `financial_type.uuid` picker to the kind of row a board holds.
 *
 * One table holds every category — a deduction type and a balance type are both
 * rows in it — and the backend deliberately left the reference unscoped, since
 * hard-coding one category would be wrong at the six other sites that use the
 * same picker. So each board says which kind it means.
 *
 * Pass the result to `scopeReferenceField` from `@/shared/ui/query-filters`.
 */
export type FinancialTypeCategory = "deduction" | "pay" | "accessory" | "balance";

export const financialTypeRefScope = (category: FinancialTypeCategory) => ({
  filters: JSON.stringify({ category: { $eq: category } }),
});

/** The field every one of those query-configs names it. */
export const FINANCIAL_TYPE_FIELD = "financial_type.uuid";
