import {
  companySelection,
  serializeCompanySelection,
  type CompanySelection,
} from "./company-selection";

/**
 * Cache scope: `<orgUuid>|all` or `<orgUuid>|<a>,<b>`. The brand only stops a
 * plain string from posing as a key (`scopeKey()` is the one way to make
 * one). It does NOT stop the reverse: a `ScopeKey` is still a `string`, so it
 * type-checks as a `company_uuid`, a header value or an `includes()` argument
 * without a cast. Keeping keys out of requests is a review rule (README), not
 * a compiler check.
 */
export type ScopeKey = string & { readonly __scopeKey: true };

const SCOPE_SEPARATOR = "|";

/** `all` or the canonical comma-joined ids — the selection half of a scope key. */
export const selectionKey = (selection: CompanySelection): string =>
  serializeCompanySelection(selection) ?? "all";

export const scopeKey = (orgUuid: string, selection: CompanySelection): ScopeKey =>
  `${orgUuid}${SCOPE_SEPARATOR}${selectionKey(selection)}` as ScopeKey;

/**
 * Inverse of `scopeKey`, for code that only has the key (query-key inspection,
 * cache invalidation by org). Strict: a key whose selection half is not
 * canonical was never produced by `scopeKey`, so it is rejected rather than
 * repaired.
 */
export const parseScopeKey = (
  key: string,
): { orgUuid: string; selection: CompanySelection } | null => {
  const separatorAt = key.indexOf(SCOPE_SEPARATOR);
  if (separatorAt <= 0) return null;
  const orgUuid = key.slice(0, separatorAt);
  const rest = key.slice(separatorAt + 1);
  if (rest === "all") return { orgUuid, selection: { kind: "all" } };
  const selection = companySelection([rest]);
  if (selectionKey(selection) !== rest) return null;
  return { orgUuid, selection };
};
