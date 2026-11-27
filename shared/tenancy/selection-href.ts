import { COMPANY_PARAM, type CompanySelection } from "./company-selection";
import { scopedHref } from "./scoped-href";

/**
 * The browser pathname without its org segment: `/acme/loads/1` → `/loads/1`,
 * `/acme` → `/`. What `scopedHref` takes as `path`, so a URL can be rebuilt
 * under the canonical slug (also when the segment was a legacy uuid).
 */
export const appRelativePathname = (pathname: string | null | undefined): string => {
  const rest = (pathname ?? "").replace(/^\/*[^/]*/, "");
  return rest === "" ? "/" : rest;
};

/** `window.location.hash` on the client (`""` or `#…`); `""` on the server, which has no fragment to keep. */
export const currentHash = (): string =>
  typeof window === "undefined" ? "" : window.location.hash;

/**
 * The current URL with only its `company` param rewritten — the write path of
 * `useSetCompanySelection` and the URL sync. Every other param is kept, so a
 * selection change never races a URL-bound filter (`useUrlParam`); the hash is
 * kept too (`usePathname` / `useSearchParams` never carry it, so callers pass
 * `currentHash()`), or a tab keyed on the fragment would reset. Not
 * `buildUrlWithParam`: `URLSearchParams.set` would encode the id separator as
 * `%2C`, spelling the same selection differently from every `scopedHref` link.
 */
export const selectionHref = (
  orgSlug: string,
  pathname: string,
  search: string,
  selection: CompanySelection,
  hash = "",
): string => {
  const params = new URLSearchParams(search);
  params.delete(COMPANY_PARAM);
  const query = params.toString();
  const path = appRelativePathname(pathname);
  const fragment = hash === "" || hash.startsWith("#") ? hash : `#${hash}`;
  return scopedHref(orgSlug, `${path}${query ? `?${query}` : ""}${fragment}`, selection);
};

/**
 * How a selection rewrite lands. A rewrite that keeps the pathname (only
 * `company` changes) goes through `history.replaceState`: `window.location`
 * changes synchronously — before any request of the same commit reads it via
 * `readScopeFromLocation()` — and Next syncs `useSearchParams` from it without
 * a server round-trip. A rewrite that also changes the path (a legacy uuid
 * segment rebuilt under the slug) needs `router.replace`.
 */
export const selectionReplaceMode = (pathname: string, href: string): "history" | "router" =>
  href.split(/[?#]/)[0] === pathname ? "history" : "router";
