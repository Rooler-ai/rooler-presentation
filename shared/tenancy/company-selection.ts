import { isUuid } from "@/shared/lib/uuid";

/** The query param that carries the company selection: `?company=<uuid>,<uuid>`. */
export const COMPANY_PARAM = "company";

/**
 * Which companies of the organization the page is scoped to. `all` is the
 * absence of the param — there is no `company=all` literal on the wire.
 */
export type CompanySelection =
  { readonly kind: "all" } | { readonly kind: "companies"; readonly ids: readonly string[] };

/** Accessible companies, typed structurally so `MeCompany[]` and any `{uuid}` row list fit. */
export type AccessibleCompanies = readonly { readonly uuid: string }[];

export const ALL_COMPANIES: CompanySelection = Object.freeze({ kind: "all" });

/** Anything a selection can be read from: search params (incl. Next's read-only ones) or a search string. */
export type SelectionSource = Pick<URLSearchParams, "getAll"> | string | null | undefined;

/**
 * Canonical id list: lower-cased valid uuids, deduped, sorted. Sorting makes
 * `b,a` and `a,b` one URL and one cache key; junk is dropped rather than
 * failing, because the URL is user-editable.
 */
const canonicalIds = (values: Iterable<string>): string[] => {
  const ids = new Set<string>();
  for (const value of values) {
    for (const part of value.split(",")) {
      const id = part.trim().toLowerCase();
      if (isUuid(id)) ids.add(id);
    }
  }
  return [...ids].sort();
};

/** Builds a canonical selection from any id list; no valid id → `all`. */
export const companySelection = (ids: Iterable<string>): CompanySelection => {
  const canonical = canonicalIds(ids);
  return canonical.length > 0 ? { kind: "companies", ids: canonical } : ALL_COMPANIES;
};

const paramValues = (source: SelectionSource): string[] => {
  if (!source) return [];
  const params = typeof source === "string" ? new URLSearchParams(source) : source;
  return params.getAll(COMPANY_PARAM);
};

/**
 * Reads the selection from the query. Repeated params (`?company=a&company=b`)
 * are merged so a hand-built link still works; absent / empty / no valid
 * uuid → `all`.
 */
export const parseCompanySelection = (source: SelectionSource): CompanySelection =>
  companySelection(paramValues(source));

/** The `company` param value, or `null` for `all` — the param is omitted, never `company=all`. */
export const serializeCompanySelection = (selection: CompanySelection): string | null => {
  if (selection.kind === "all") return null;
  const ids = canonicalIds(selection.ids);
  return ids.length > 0 ? ids.join(",") : null;
};

/**
 * Whether the raw `company` param value already spells its selection
 * canonically. Absent (`null`) is canonical; `""`, `all`, unsorted, duplicate,
 * upper-case or junk ids are not. The URL sync replaces the URL when this is
 * false, so one selection never lives under two cache keys.
 */
export const isCanonicalSelectionParam = (raw: string | null | undefined): boolean => {
  if (raw === null || raw === undefined) return true;
  return serializeCompanySelection(companySelection([raw])) === raw;
};

export const isSingleCompany = (
  selection: CompanySelection,
): selection is { readonly kind: "companies"; readonly ids: readonly [string] } =>
  selection.kind === "companies" && selection.ids.length === 1;

/**
 * The one company the page acts on, or `null` when it spans several. Nothing
 * selected in a one-company org counts as that company — the backend resolves
 * "exactly one selected" the same way, so such an org never sees a picker.
 * Always lower-case, whichever branch answers: the URL parser canonicalises
 * ids but an auth-me row is verbatim, and consumers compare with `===`.
 */
export const singleCompanyUuid = (
  selection: CompanySelection,
  accessible: AccessibleCompanies,
): string | null => {
  if (isSingleCompany(selection)) return selection.ids[0].toLowerCase();
  if (selection.kind === "all" && accessible.length === 1) {
    return accessible[0]?.uuid.toLowerCase() ?? null;
  }
  return null;
};

const accessibleIdSet = (accessible: AccessibleCompanies): Set<string> =>
  new Set(accessible.map((company) => company.uuid.toLowerCase()));

/**
 * Drops ids the user cannot access (stale bookmark, revoked access); none left
 * → `all`. Returns the same object when nothing changed, so memoised
 * consumers do not re-render.
 */
export const sanitizeSelection = (
  selection: CompanySelection,
  accessible: AccessibleCompanies,
): CompanySelection => {
  if (selection.kind === "all") return selection;
  const allowed = accessibleIdSet(accessible);
  const kept = selection.ids.filter((id) => allowed.has(id.toLowerCase()));
  if (kept.length === selection.ids.length) return selection;
  return companySelection(kept);
};

/** Every selected id is accessible (`all` always is). */
export const selectionIsAccessible = (
  selection: CompanySelection,
  accessible: AccessibleCompanies,
): boolean => {
  if (selection.kind === "all") return true;
  const allowed = accessibleIdSet(accessible);
  return selection.ids.every((id) => allowed.has(id.toLowerCase()));
};

/**
 * Same selection, compared by value: a parsed URL and a picker's draft are
 * never the same object, and `b,a` equals `a,b` because both canonicalise.
 */
export const selectionEquals = (a: CompanySelection, b: CompanySelection): boolean =>
  serializeCompanySelection(a) === serializeCompanySelection(b);
