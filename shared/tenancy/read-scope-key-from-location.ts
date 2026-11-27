import type { MeOrgContextResponse } from "@/shared/api/generated/models";
import { queryClient } from "@/shared/api/query-client";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";
import { sanitizeSelection } from "./company-selection";
import { accessibleCompaniesFromMe } from "./me-companies";
import { segmentNamesOrganization } from "./org-segment";
import { readScopeFromLocation } from "./read-scope-from-location";
import { scopeKey, type ScopeKey } from "./scope-key";

/**
 * `useScopeKey()` for code outside React — imperative cache readers and
 * writers (`queryClient.setQueryData` from a realtime handler, a `getState()`
 * replacement). The selection comes from the live URL and the organization
 * from the auth-me cache: the same two sources the hooks read, and the ids are
 * sanitized against the accessible companies the same way, so an imperative
 * write lands on the key the page's query observes. `null` on the server, on
 * a global route, and while the context is not cached — nothing is scoped then.
 */
export const readScopeKeyFromLocation = (): ScopeKey | null => {
  const scope = readScopeFromLocation();
  if (!scope?.orgSegment) return null;
  const me =
    queryClient.getQueryData<Pick<MeOrgContextResponse, "organization" | "companies">>(
      AUTH_ME_QUERY_KEY,
    );
  const organization = me?.organization;
  if (!organization || !segmentNamesOrganization(scope.orgSegment, organization)) return null;
  const accessible = accessibleCompaniesFromMe(me);
  const selection = accessible ? sanitizeSelection(scope.selection, accessible) : scope.selection;
  return scopeKey(organization.uuid, selection);
};
