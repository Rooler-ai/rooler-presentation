/** A row with a company uuid — `useSelectedCompanies()` rows, or any narrower shape. */
interface CompanyRow {
  readonly uuid: string;
}

/**
 * Whose record "My company" opens (`GET /carriers/mine?company_uuid=`): the one
 * company the page is scoped to; else the operator's pick, as long as it is still
 * in the selection; else the first company of the selection, so the tab never
 * opens empty under several companies. `null` while the companies are unknown.
 */
export function resolveMineCompany(
  singleCompanyId: string | null,
  picked: string | null,
  selected: readonly CompanyRow[],
): string | null {
  if (singleCompanyId) return singleCompanyId;
  const pick = picked?.toLowerCase();
  if (pick && selected.some((company) => company.uuid.toLowerCase() === pick)) return picked;
  return selected[0]?.uuid ?? null;
}
