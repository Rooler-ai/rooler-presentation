/**
 * Financial types — the catalogue naming what a charge or pay line is for
 * (`/settings/accounting/financial-types`). Replaces nothing: charge/pay
 * tariffs were removed server-side, this is a separate concept that AP lines
 * reference by uuid.
 * Import from `@features/accounting/financial-types` only; avoid deep imports.
 */
export {
  FinancialTypesTable,
  FinancialTypesPage,
  FinancialTypeCategoryBadge,
  FinancialTypeFormDialog,
  type FinancialTypeFormDialogProps,
} from "./ui";
export {
  useInfiniteFinancialTypesQuery,
  useFinancialTypeDetailQuery,
  type FinancialTypesQueryParams,
} from "./hooks";
export { FINANCIAL_TYPE_CATEGORY_LABELS, FINANCIAL_TYPE_CATEGORY_VALUES } from "./model/labels";
export { financialTypeKeys } from "./api/query-keys";
