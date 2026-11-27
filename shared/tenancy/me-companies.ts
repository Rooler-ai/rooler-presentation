import type { MeOrgContextResponse } from "@/shared/api/generated/models";
import type { AccessibleCompanies } from "./company-selection";

const NO_COMPANIES: AccessibleCompanies = Object.freeze([]);

type MeCompaniesSource = Pick<MeOrgContextResponse, "companies"> | null | undefined;

const hasUuid = (row: unknown): row is { uuid: string } =>
  typeof row === "object" &&
  row !== null &&
  typeof (row as { uuid?: unknown }).uuid === "string" &&
  (row as { uuid: string }).uuid !== "";

/**
 * Accessible companies from the auth-me cache, `undefined` while they are not
 * known: the cache is empty, or its rows carry no `uuid` (`hasUuid` is a plain
 * shape guard — the cache is typed `MeOrgContextResponse`, but a test or a
 * partial seed may hold less). Only an org-context `companies: []` is a known
 * empty list. The distinction matters: the sync and the hooks sanitize the
 * URL's ids against a known list only — an unknown one read as "no companies"
 * would strip every `?company=` and warn about a link that is fine.
 */
export const accessibleCompaniesFromMe = (
  me: MeCompaniesSource,
): AccessibleCompanies | undefined => {
  const rows: unknown = me?.companies;
  if (!Array.isArray(rows) || !rows.every(hasUuid)) return undefined;
  return rows.length > 0 ? rows : NO_COMPANIES;
};
