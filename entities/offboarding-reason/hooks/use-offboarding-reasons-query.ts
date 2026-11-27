"use client";

import { useQuery } from "@tanstack/react-query";

import { hrOffboardingTemplatesListOffboardingReasonsRoute } from "@/shared/api/generated/hr-offboarding-templates/hr-offboarding-templates";
import { useScopeKey } from "@/shared/tenancy";

import { offboardingReasonKeys } from "../api/query-keys";

/**
 * Exit-reason catalog: organization-configurable, unpaginated, hidden reasons
 * included (`is_active: false`). The backend adds the standard reasons on the
 * first read, so this never legitimately returns an empty list.
 */
export function useOffboardingReasonsQuery(enabled = true) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: offboardingReasonKeys.sub(scopeKey, "reasons"),
    queryFn: () => hrOffboardingTemplatesListOffboardingReasonsRoute(),
    enabled: Boolean(scopeKey) && enabled,
    staleTime: 5 * 60_000,
  });
}
