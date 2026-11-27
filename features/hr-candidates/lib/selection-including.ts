import { companySelection, type CompanySelection } from "@/shared/tenancy";

/**
 * The selection to land on after a write that created rows in `companyUuid`
 * (a hire: the driver, its contract and the onboarding process). Already
 * covered — `all`, or the id is selected — → `undefined`: keep the user's
 * URL as it is. Otherwise WIDEN the selection by that company (triage M6),
 * so the page we jump to can show what was just created; never narrow to it.
 */
export const selectionIncluding = (
  selection: CompanySelection,
  companyUuid: string,
): CompanySelection | undefined => {
  if (selection.kind === "all") return undefined;
  const uuid = companyUuid.toLowerCase();
  if (selection.ids.some((id) => id.toLowerCase() === uuid)) return undefined;
  return companySelection([...selection.ids, companyUuid]);
};
