"use client";

import { useKnownAccessibleCompanies, useSingleCompanyId } from "@/shared/tenancy";

/**
 * Whether a company column / badge earns its place: the selection spans
 * several companies (`useSingleCompanyId() === null`). Hidden under one
 * selected company and in a one-company organization, and while the
 * accessible companies are not known yet (no column flashing in for a frame).
 * Pure core, for tests.
 */
export const showCompanyColumn = (
  singleCompanyId: string | null,
  companiesKnown: boolean,
): boolean => companiesKnown && singleCompanyId === null;

/** `true` when the page shows several companies — gate `companyColumn` / `CompanyBadge` on it. */
export function useShowCompanyColumn(): boolean {
  const single = useSingleCompanyId();
  const known = useKnownAccessibleCompanies() !== undefined;
  return showCompanyColumn(single, known);
}
