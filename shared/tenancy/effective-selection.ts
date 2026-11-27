import {
  COMPANY_PARAM,
  companySelection,
  sanitizeSelection,
  type AccessibleCompanies,
  type CompanySelection,
} from "./company-selection";

/**
 * The decoded `company` values joined with `,` — the memo key of the
 * selection hooks. The parser splits every value on `,`, so the joined string
 * parses exactly like the separate values; it is never parsed as a query
 * string again (that would percent-decode a second time: `%252C` → `,`).
 */
export const joinCompanyParam = (params: Pick<URLSearchParams, "getAll">): string =>
  params.getAll(COMPANY_PARAM).join(",");

/**
 * The selection the page uses for cache keys and writes: the URL's ids,
 * canonicalised, minus the ones the user cannot access once the accessible
 * companies are known (`undefined` = not known yet — the shell's auth-me gate
 * keeps scoped queries off until then). So a forbidden id never reaches a
 * query key or `useSingleCompanyId`, even in the commit before the URL sync
 * has rewritten the URL.
 */
export const effectiveSelection = (
  joinedParam: string,
  accessible: AccessibleCompanies | undefined,
): CompanySelection => {
  const parsed = companySelection([joinedParam]);
  return accessible ? sanitizeSelection(parsed, accessible) : parsed;
};
