"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { MeOrgContextResponse } from "@/shared/api/generated/models";
import { useAuthMeCache } from "@/shared/auth/auth-me-cache";
import {
  singleCompanyUuid,
  type AccessibleCompanies,
  type CompanySelection,
} from "./company-selection";
import { effectiveSelection, joinCompanyParam } from "./effective-selection";
import { accessibleCompaniesFromMe } from "./me-companies";
import { resolveScopedHref } from "./resolve-scoped-href";
import { scopeKey, type ScopeKey } from "./scope-key";
import { currentHash, selectionHref } from "./selection-href";
import { useOrg, useOrgOptional } from "./tenancy-context";

export { appRelativePathname } from "./selection-href";

/**
 * Accessible companies from the auth-me cache, `undefined` while the cache is
 * empty (the `hasUuid` check in `accessibleCompaniesFromMe` is a plain shape
 * guard, not a legacy path). Read through a cache listener, not a `skipToken`
 * observer — such an observer overwrites the query's options and breaks the
 * next auth-me invalidate. `shared/` never imports `useMe()` upward. Shared
 * with the per-company-write hooks (`useTargetCompanyUuid`, `CompanyField`)
 * so the rows a form offers and the id a hook resolves come from one list.
 */
export const useKnownAccessibleCompanies = (): AccessibleCompanies | undefined => {
  const data = useAuthMeCache<Pick<MeOrgContextResponse, "companies">>();
  return useMemo(() => accessibleCompaniesFromMe(data), [data]);
};

/**
 * The company selection of the current URL (`?company=` absent = all), minus
 * the ids the user cannot access once the accessible companies are known — so
 * a stale or foreign id never reaches a query key or a write, even in the
 * commit before `useCompanySelectionSync` rewrites the URL. The same object
 * for as long as the raw param and the companies are unchanged, safe in deps.
 */
export const useCompanySelection = (): CompanySelection => {
  const joined = joinCompanyParam(useSearchParams());
  const accessible = useKnownAccessibleCompanies();
  return useMemo(() => effectiveSelection(joined, accessible), [joined, accessible]);
};

/** The selected company uuids, or `null` for all — for callers that only need the id list. */
export const useSelectedCompanyUuids = (): readonly string[] | null => {
  const selection = useCompanySelection();
  return selection.kind === "companies" ? selection.ids : null;
};

/**
 * Query-key segment `<orgUuid>|all` / `<orgUuid>|a,b`. Dev-throws outside
 * `/[org]` (via `useOrg`); in production `useOrg` reported and answered an
 * empty organization, and the key stays falsy (`""`) there so every
 * `enabled: Boolean(scopeKey)` gate holds instead of firing `|all` requests.
 */
export const useScopeKey = (): ScopeKey => {
  const { uuid } = useOrg();
  const selection = useCompanySelection();
  return useMemo(() => (uuid ? scopeKey(uuid, selection) : ("" as ScopeKey)), [uuid, selection]);
};

/** `useScopeKey` for code that also renders on global routes: `null` outside `/[org]`. */
export const useScopeKeyOptional = (): ScopeKey | null => {
  const organization = useOrgOptional();
  const selection = useCompanySelection();
  return useMemo(
    () => (organization ? scopeKey(organization.uuid, selection) : null),
    [organization, selection],
  );
};

/**
 * The one company the page acts on — the single selected id, or the only
 * accessible company when nothing is selected — else `null` (a
 * multi-selection: writes must ask which company).
 */
export const useSingleCompanyId = (): string | null => {
  const selection = useCompanySelection();
  const companies = useKnownAccessibleCompanies();
  return useMemo(() => singleCompanyUuid(selection, companies ?? []), [selection, companies]);
};

/** What `useScopedHref` returns: `(path, selection?) => href`, bound to the page's organization. */
export type ScopedHrefBuilder = (path: string, selection?: CompanySelection) => string;

/**
 * `resolveScopedHref` bound to the page's organization and selection — for a
 * component that composes several links by hand (a menu, a cell with more
 * than one target, `window.open`); a single link is `<ScopedLink>`. The same
 * function for as long as the org and the selection are unchanged, safe in
 * deps. `selection` lets one link deliberately target other companies. An
 * external, page-relative, global (`/login`) or already-scoped href comes
 * back untouched. Dev-throws outside `/[org]` (via `useOrg`).
 */
export const useScopedHref = (): ScopedHrefBuilder => {
  const { slug } = useOrg();
  const current = useCompanySelection();
  return useCallback(
    (path: string, selection: CompanySelection = current) =>
      resolveScopedHref(slug, path, selection),
    [slug, current],
  );
};

/**
 * The write path of every picker: `router.replace` of the current URL with
 * only the `company` param rewritten (absent for all), every other param and
 * the hash kept.
 * A transition navigation, not a shallow one: the URL and the hooks change
 * when it commits, and the page segment re-renders on the server for the new
 * search params (one RSC request); the `[org]` layout stays mounted.
 * `useScopeKey()`-keyed queries then re-key and the previous key's data stays
 * cached for `gcTime`. A picker only offers accessible companies, so the
 * window before the commit never sends a forbidden id.
 */
export const useSetCompanySelection = (): ((next: CompanySelection) => void) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { slug } = useOrg();

  return useCallback(
    (next: CompanySelection) => {
      // Outside the provider in production (`useOrg` reported it): no org to
      // build the URL from, and `/<page>` would be read as an org slug.
      if (!slug) return;
      // The hash is read here, at call time: the hooks never carry it.
      router.replace(selectionHref(slug, pathname, searchParams.toString(), next, currentHash()), {
        scroll: false,
      });
    },
    [router, pathname, searchParams, slug],
  );
};
