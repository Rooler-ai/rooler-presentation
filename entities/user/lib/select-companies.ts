import type { CompanySelection } from "@/shared/tenancy";

/**
 * The rows of `companies` the selection names: the list itself for `all`
 * (same reference, so it is stable in deps), the matching rows in list order
 * for a company list. An id without a row (the cache not yet refetched after
 * a revoke; `useCompanySelection` already drops inaccessible ids) is simply
 * absent. Pure — the hook is `useSelectedCompanies`.
 */
export const selectCompanies = <T extends { uuid: string }>(
  selection: CompanySelection,
  companies: T[],
): T[] => {
  if (selection.kind === "all") return companies;
  const wanted = new Set(selection.ids.map((id) => id.toLowerCase()));
  return companies.filter((company) => wanted.has(company.uuid.toLowerCase()));
};
