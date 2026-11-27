"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOnboardingTemplatesApi } from "../api/requests";
import { hrOnboardingTemplatesKeys } from "../api/query-keys";

export function useOnboardingTemplateDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrOnboardingTemplatesKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => hrOnboardingTemplatesApi.get(uuid as string),
    enabled: Boolean(scopeKey && uuid),
  });
}
