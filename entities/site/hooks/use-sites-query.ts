"use client";

import { useQuery } from "@tanstack/react-query";

import {
  settingsCompanySitesGetSite,
  settingsCompanySitesListSites,
} from "@/shared/api/generated/settings-—-company-sites/settings-—-company-sites";
import {
  COMPANY_SETTINGS_SECTION_PERMISSIONS,
  hasAnyPermission,
  usePermissions,
} from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { siteKeys } from "../api/query-keys";
import type { SiteRole } from "../model/site";

export interface SitesQueryParams {
  /** Sites with any of these roles; none = every role. */
  role?: SiteRole | readonly SiteRole[];
  /** `true` / `false` filters; leave out for both. */
  active?: boolean;
}

/**
 * The read gate: any of `truck:read`, `trailer:read`, `driver:read`,
 * `company_config:read`, `claim:read` (the backend's rule, mirrored by the
 * Sites settings section).
 */
function useCanReadSites(): boolean {
  const permissions = usePermissions();
  return (
    permissions !== undefined &&
    hasAnyPermission(permissions, COMPANY_SETTINGS_SECTION_PERMISSIONS.sites)
  );
}

const roleList = (role: SitesQueryParams["role"]): SiteRole[] | undefined => {
  if (!role) return undefined;
  const roles = typeof role === "string" ? [role] : [...role];
  return roles.length > 0 ? roles : undefined;
};

/** `GET /settings/sites` — the selected companies' sites, by name (not paged). */
export function useSitesQuery(params: SitesQueryParams = {}) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadSites();
  const role = roleList(params.role);
  const request = { role, active: params.active };
  return useQuery({
    queryKey: siteKeys.list(scopeKey, request),
    queryFn: () => settingsCompanySitesListSites(request),
    enabled: Boolean(scopeKey) && canRead,
  });
}

/** `GET /settings/sites/{uuid}` — one site; `null` / `""` waits. */
export function useSiteQuery(uuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadSites();
  return useQuery({
    queryKey: siteKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => settingsCompanySitesGetSite(uuid as string),
    enabled: Boolean(scopeKey) && canRead && Boolean(uuid),
  });
}
