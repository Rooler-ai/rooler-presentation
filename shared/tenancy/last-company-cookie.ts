import { companySelection, ALL_COMPANIES, type CompanySelection } from "./company-selection";
import { selectionKey } from "./scope-key";
import { isUuid } from "@/shared/lib/uuid";

/**
 * Remembers the last company selection per organization so `/` can land where
 * the user left off (ADR 0004 rule 6). The URL stays the source of truth — the
 * cookie is read only by the root redirect, never by a page.
 */
export const LAST_COMPANY_COOKIE = "rooler_last_company";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** `<orgUuid>:<all | a,b>` — `:` rather than the cache key's `|`, so a stale cookie from another org is recognisable. */
export const serializeLastCompany = (orgUuid: string, selection: CompanySelection): string =>
  `${orgUuid.toLowerCase()}:${selectionKey(selection)}`;

/**
 * The value as written (percent-encoded) or as a parser that already decoded
 * it hands it over (Next's `cookies()` does); `null` for a broken escape. A
 * well-formed value has no `%`, so decoding an already decoded one is a no-op.
 */
const decodeCookieValue = (raw: string): string | null => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
};

/**
 * The remembered selection for `orgUuid`; `null` when the cookie is missing,
 * malformed or belongs to another organization (the user switched orgs — the
 * old companies would be rejected by the backend anyway).
 */
export const parseLastCompany = (
  encoded: string | null | undefined,
  orgUuid: string,
): CompanySelection | null => {
  if (!encoded) return null;
  const raw = decodeCookieValue(encoded);
  if (!raw) return null;
  const separatorAt = raw.indexOf(":");
  if (separatorAt === -1) return null;
  if (raw.slice(0, separatorAt).toLowerCase() !== orgUuid.toLowerCase()) return null;

  const key = raw.slice(separatorAt + 1);
  if (key === "all") return ALL_COMPANIES;
  const ids = key.split(",");
  if (ids.length === 0 || !ids.every((id) => isUuid(id))) return null;
  return companySelection(ids);
};

/**
 * Client side; a no-op during SSR. One `document.cookie` set per selection
 * change is cheap. The value is percent-encoded: RFC 6265 forbids `,` (the id
 * separator) in a cookie value, and an intermediary that honours that would
 * truncate the list to its first id.
 */
export const writeLastCompanyCookie = (orgUuid: string, selection: CompanySelection): void => {
  if (typeof document === "undefined") return;
  const value = encodeURIComponent(serializeLastCompany(orgUuid, selection));
  document.cookie = `${LAST_COMPANY_COOKIE}=${value}; Path=/; SameSite=Lax; Max-Age=${ONE_YEAR_SECONDS}`;
};

/** Minimal shape of `next/headers` `cookies()`, so this module stays importable from the client bundle. */
export type CookieReader = { get(name: string): { value: string } | undefined };

/** Server side (RSC / route handler): the remembered selection for `orgUuid`, or `null`. `cookies()` hands the value decoded. */
export const readLastCompany = (cookies: CookieReader, orgUuid: string): CompanySelection | null =>
  parseLastCompany(cookies.get(LAST_COMPANY_COOKIE)?.value, orgUuid);
