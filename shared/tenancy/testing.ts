import { queryClient } from "@/shared/api/query-client";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";
import { parseCompanySelection } from "./company-selection";
import { scopeKey, type ScopeKey } from "./scope-key";

/** The organization every scope test runs under unless it says otherwise. */
export const TEST_ORGANIZATION = Object.freeze({
  uuid: "0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0a",
  name: "Acme",
  slug: "acme",
});

type StubbedWindow = { location: { pathname: string; search: string } };

/**
 * For unit tests of code outside React that reads the scope with
 * `readScopeKeyFromLocation()` (imperative cache writers): puts a tenant URL
 * on `window` and the organization into the singleton query client's auth-me
 * cache, and returns the key those readers (and the hooks) resolve to. Call
 * after `queryClient.clear()`, which drops the seed; `restoreTenantScope`
 * removes the window again.
 */
export const stubTenantScope = ({
  pathname = `/${TEST_ORGANIZATION.slug}/loads`,
  search = "",
  organization = TEST_ORGANIZATION,
  companies = [] as readonly { readonly uuid: string }[],
}: {
  pathname?: string;
  search?: string;
  organization?: { uuid: string; name: string; slug: string };
  companies?: readonly { readonly uuid: string }[];
} = {}): ScopeKey => {
  (globalThis as { window?: StubbedWindow }).window = { location: { pathname, search } };
  queryClient.setQueryData(AUTH_ME_QUERY_KEY, { organization, companies });
  return scopeKey(organization.uuid, parseCompanySelection(search));
};

export const restoreTenantScope = (): void => {
  delete (globalThis as { window?: StubbedWindow }).window;
};
