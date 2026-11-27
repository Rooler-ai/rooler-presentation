"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";

import {
  ALL_COMPANIES,
  readScopeFromLocation,
  resolveScopedHref,
  useOrgOptional,
  type CompanySelection,
  type OrgSegment,
} from "@/shared/tenancy";

type AppRouter = ReturnType<typeof useRouter>;

export type ScopedNavigateOptions = NonNullable<Parameters<AppRouter["push"]>[1]> & {
  /** Navigate under other companies than the current selection. */
  company?: CompanySelection;
};
export type ScopedPrefetchOptions = NonNullable<Parameters<AppRouter["prefetch"]>[1]>;

export interface ScopedRouter {
  /** `router.push` of the scoped href — `path` is app-relative (`/loads/1?tab=info`). */
  push(path: string, options?: ScopedNavigateOptions): void;
  replace(path: string, options?: ScopedNavigateOptions): void;
  prefetch(path: string, options?: ScopedPrefetchOptions): void;
  back(): void;
  forward(): void;
  refresh(): void;
  /** The href `push` would navigate to — for `window.open`, a copy button, `history`. */
  href(path: string, company?: CompanySelection): string;
}

/** The path segment an `OrgSegment` stands for; a legacy uuid is left for the layout's redirect. */
const segmentOf = (segment: OrgSegment | null | undefined): string | null =>
  segment?.kind === "slug" ? segment.slug : segment?.kind === "uuid" ? segment.uuid : null;

/**
 * `next/navigation`'s router for app-relative paths: every `push` / `replace`
 * / `prefetch` goes through `resolveScopedHref`, so a navigation keeps the
 * organization and the company selection (an external, global or already
 * scoped href passes through). The organization is the page's; outside
 * `/[org]` (the root providers) it is read from the URL at call time, which
 * is also where the selection comes from — a navigation is an event, not a
 * render, so the router stays one stable object across selection changes
 * (safe in effect deps, like `useRouter()`'s) instead of re-subscribing to
 * `useSearchParams()`.
 */
export const useScopedRouter = (): ScopedRouter => {
  const router = useRouter();
  const org = useOrgOptional();
  const slug = org?.slug ?? null;

  return useMemo<ScopedRouter>(() => {
    const href = (path: string, company?: CompanySelection) => {
      const location = readScopeFromLocation();
      const orgSlug = slug ?? segmentOf(location?.orgSegment);
      return resolveScopedHref(orgSlug, path, company ?? location?.selection ?? ALL_COMPANIES);
    };
    return {
      href,
      push: (path, { company, ...options } = {}) => router.push(href(path, company), options),
      replace: (path, { company, ...options } = {}) => router.replace(href(path, company), options),
      prefetch: (path, options) => router.prefetch(href(path), options),
      back: () => router.back(),
      forward: () => router.forward(),
      refresh: () => router.refresh(),
    };
  }, [router, slug]);
};
