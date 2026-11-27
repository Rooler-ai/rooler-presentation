"use client";

import { useQuery } from "@tanstack/react-query";

import { hrOnboardingTemplatesListOnboardingTemplates } from "@/shared/api/generated/hr-onboarding-templates/hr-onboarding-templates";
import { fetchAllPages } from "@/shared/api/pagination";
import { useScopeKey } from "@/shared/tenancy";

import { onboardingTemplateKeys } from "../api/query-keys";

/**
 * Active onboarding templates, by name, for a template picker — a candidate
 * Hire and a driver Rehire both snapshot one. Keyed under the templates root,
 * so saving a template in the builder refreshes every picker.
 */
export function useOnboardingTemplateOptionsQuery(enabled = true) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: onboardingTemplateKeys.sub(scopeKey, "options"),
    // The picker needs every active template — backend caps `limit` at 100,
    // so exhaust the pages instead of silently truncating at one.
    queryFn: () =>
      fetchAllPages((pagination) =>
        hrOnboardingTemplatesListOnboardingTemplates({
          filters: JSON.stringify({ is_active: { $eq: true } }),
          sort: "name:asc",
          ...pagination,
        }),
      ),
    enabled: Boolean(scopeKey) && enabled,
  });
}
