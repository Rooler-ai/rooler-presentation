"use client";

import { useMemo } from "react";
import { queryClient } from "@/shared/api/query-client";
import type { MeOrgContextResponse } from "@/shared/api/types";
import { useAuthMeCache } from "@/shared/auth/auth-me-cache";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";
import { resolveAuthMeRbac } from "@/shared/auth/me-context";
import type { Permission, Role } from "./permissions";

/**
 * Reads the auth/me cache through `useAuthMeCache` — a cache listener, never
 * an observer: `useAuthMeQuery` (`entities/user`) stays the single fetching
 * observer, so `shared` never imports upward and nothing here can overwrite
 * that query's `queryFn` (a `skipToken` observer did, and broke the next
 * auth-me invalidate).
 *
 * The context is organization-wide (one role, one permission set for every
 * company), so nothing here reads the URL or the company selection: the same
 * gates render for every `?company=` choice.
 */
const useResolvedRbac = () => {
  const data = useAuthMeCache<MeOrgContextResponse>();
  return useMemo(() => resolveAuthMeRbac(data), [data]);
};

/**
 * Returns `true` when the current user may perform the given action
 * anywhere in the organization.
 */
export const useCan = (permission: Permission): boolean => {
  const { permissions } = useResolvedRbac();
  return permissions?.includes(permission) ?? false;
};

/**
 * Granted permission set of the organization, `undefined` while auth/me is
 * not resolved yet. For any-of checks (route guards, nav filtering) — callers
 * that redirect/hide should treat `undefined` as "allow" to avoid a
 * flash-redirect during the initial load. Single checks: prefer `useCan`.
 */
export const usePermissions = (): string[] | undefined => {
  const { permissions } = useResolvedRbac();
  return permissions;
};

/**
 * Non-hook check (e.g. `mutationFn`). Same org-wide RBAC as `useCan`, read
 * straight from the browser query client; `false` while the cache is empty.
 */
export const canDo = (permission: Permission): boolean => {
  const raw = queryClient.getQueryData<MeOrgContextResponse>(AUTH_ME_QUERY_KEY);
  const { permissions } = resolveAuthMeRbac(raw);
  return permissions?.includes(permission) ?? false;
};

/**
 * Exact match on the organization role's slug (`me.role.slug`). Rare —
 * prefer permissions (`useCan`). A custom role without a slug never matches.
 */
export const useHasRole = (role: Role): boolean => {
  const { role: current } = useResolvedRbac();
  return current === role;
};
