import {
  ALL_COMPANIES,
  companySelection,
  selectionEquals,
  type CompanySelection,
} from "./company-selection";
import { readScopeFromLocation } from "./read-scope-from-location";
import { currentHash, selectionHref, selectionReplaceMode } from "./selection-href";

/** The selection minus one company; nothing left → all (the param is removed). */
export const selectionWithoutCompany = (
  selection: CompanySelection,
  companyUuid: string,
): CompanySelection => {
  if (selection.kind === "all") return selection;
  const uuid = companyUuid.toLowerCase();
  const kept = selection.ids.filter((id) => id.toLowerCase() !== uuid);
  return kept.length === 0 ? ALL_COMPANIES : companySelection(kept);
};

/**
 * The first path segment exactly as the URL spells it. Not the parsed
 * `OrgSegment`: `parseOrgSegment` lower-cases a uuid, and rebuilding the href
 * from that would move an upper-case legacy URL's pathname — which this
 * helper must never do.
 */
const verbatimOrgSegment = (pathname: string): string | undefined =>
  pathname.split("/").find(Boolean);

/**
 * `useSetCompanySelection()` for code outside React — the error toast
 * dropping a company the user lost, a fallback widening to all companies
 * before it refetches. Rewrites only `company` in the live URL (other params
 * and the hash kept) with `history.replaceState`, exactly as the URL sync
 * does: `window.location` changes synchronously, so a request sent right
 * after reads the new scope, and Next syncs `useSearchParams` from it, so
 * scope-keyed queries re-key without a remount or a server round-trip.
 * Idempotent: the same selection is a no-op, and `false` says nothing was
 * replaced (also on the server and on a global route, which has no scope).
 * The pathname is never touched: the org segment is reused verbatim, and a
 * rewrite that would still move it (`selectionReplaceMode` = `router`) is
 * refused — a path change is a transition, not a `replaceState`.
 */
export const replaceCompanySelection = (next: CompanySelection): boolean => {
  const scope = readScopeFromLocation();
  if (!scope?.orgSegment) return false;
  if (selectionEquals(scope.selection, next)) return false;
  const { pathname, search } = window.location;
  const segment = verbatimOrgSegment(pathname);
  if (!segment) return false;
  const href = selectionHref(segment, pathname, search, next, currentHash());
  if (selectionReplaceMode(pathname, href) !== "history") return false;
  // `null` state: Next's patched `replaceState` copies its own history state in
  // and syncs the router.
  window.history.replaceState(null, "", href);
  return true;
};
