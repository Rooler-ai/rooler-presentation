import { parseCompanySelection, type CompanySelection } from "./company-selection";
import { orgSegmentFromPathname, type OrgSegment } from "./org-segment";

export type LocationScope = {
  /** `null` on a global route (`/login`, `/driver-app`): there is no organization to scope to. */
  readonly orgSegment: OrgSegment | null;
  readonly selection: CompanySelection;
};

/** Scope of a URL. The selection is parsed even without an org segment — the caller decides what a global route means. */
export const parseScopeFromUrl = (
  pathname: string | null | undefined,
  search: string | null | undefined,
): LocationScope => ({
  orgSegment: orgSegmentFromPathname(pathname),
  selection: parseCompanySelection(search),
});

/**
 * For senders outside React (axios interceptor, SSE streams, realtime token):
 * they cannot use hooks, and reading the live URL keeps them on the same
 * source of truth as the hooks. `null` only during SSR (no window); a global
 * route is `{ orgSegment: null, … }`, so a caller can tell the two apart.
 */
export const readScopeFromLocation = (): LocationScope | null => {
  if (typeof window === "undefined") return null;
  return parseScopeFromUrl(window.location.pathname, window.location.search);
};
