"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { siteKeys } from "@/entities/site";
import type { SiteCreate, SiteUpdate } from "@/shared/api/generated/models";
import {
  settingsCompanySitesCreateSite,
  settingsCompanySitesDeleteSite,
  settingsCompanySitesUpdateSite,
} from "@/shared/api/generated/settings-—-company-sites/settings-—-company-sites";
import { useScopeKey } from "@/shared/tenancy";
import { entitySelectKeys } from "@/shared/ui/entity-select";

/**
 * Query roots of the slices that show a site (`createQueryKeys("<root>")` →
 * `[root, scopeKey, …]`). A rename shows there, and a delete clears trucks' /
 * trailers' `home_site` and drivers' home terminal (`delete_site` in the
 * backend's `company_sites/queries.py`); work orders keep the site but show its
 * name. A feature can't import another feature, so the roots are listed here:
 * - `trucks` — `features/trucks/api/query-keys.ts`
 * - `trailers` — `features/trailers/api/query-keys.ts`
 * - `drivers` — `features/drivers/api/query-keys.ts` (incl. `homeTerminal`)
 * - `work-orders` — `features/work-orders/api/query-keys.ts`
 */
const SITE_DEPENDENT_ROOTS = ["trucks", "trailers", "drivers", "work-orders"] as const;

/** After a create: the sites lists and details, and every `site` picker. */
function useInvalidateSites() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: siteKeys.all(scopeKey) }),
      queryClient.invalidateQueries({ queryKey: entitySelectKeys.byType(scopeKey, "site") }),
    ]);
}

/** After an update / delete: the sites, plus every slice that shows a site. */
function useInvalidateSitesAndDependents() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const invalidateSites = useInvalidateSites();
  return () =>
    Promise.all([
      invalidateSites(),
      ...SITE_DEPENDENT_ROOTS.map((root) =>
        queryClient.invalidateQueries({ queryKey: [root, scopeKey ?? "none"] }),
      ),
    ]);
}

/** `POST /settings/sites` (`company_config:update`). */
export function useCreateSiteMutation() {
  const invalidate = useInvalidateSites();
  return useMutation({
    mutationFn: (body: SiteCreate) => settingsCompanySitesCreateSite(body),
    onSuccess: () => invalidate(),
  });
}

/** `PATCH /settings/sites/{uuid}` (`company_config:update`). */
export function useUpdateSiteMutation() {
  const invalidate = useInvalidateSitesAndDependents();
  return useMutation({
    mutationFn: ({ siteUuid, body }: { siteUuid: string; body: SiteUpdate }) =>
      settingsCompanySitesUpdateSite(siteUuid, body),
    onSuccess: () => invalidate(),
  });
}

/**
 * `DELETE /settings/sites/{uuid}` (`company_config:update`) — a soft delete:
 * drivers and units stop pointing at it; work orders and the OSHA log keep it.
 */
export function useDeleteSiteMutation() {
  const invalidate = useInvalidateSitesAndDependents();
  return useMutation({
    mutationFn: (siteUuid: string) => settingsCompanySitesDeleteSite(siteUuid),
    onSuccess: () => invalidate(),
  });
}
