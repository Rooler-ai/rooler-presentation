/**
 * Accessorial policies — one driver-cut rule per accessorial type (TONU /
 * Detention / Layover / Lumper), `/settings/accounting/accessorial-policies`.
 * Never sets the amount — a dispatcher reads that from the broker's
 * confirmation — only the split: full amount, contract percentage, a fixed
 * figure, or none. Not a revived `PayTariff`: that held the name too, which
 * is what collided with `FinancialType` and got it deleted. TONU / Detention
 * / Layover already live there under `category = accessory`; this holds the
 * policy alone, keyed to one of those.
 *
 * Import from `@features/accounting/accessorial-policies` only; avoid deep imports.
 */
export { AccessorialPoliciesTable, type AccessorialPoliciesTableProps } from "./ui";
export { useInfiniteAccessorialPoliciesQuery, type AccessorialPoliciesQueryParams } from "./hooks";
export { accessorialPolicyKeys } from "./api/query-keys";
