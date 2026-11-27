"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOffboardingTemplatesApi } from "../api/requests";
import { hrOffboardingTemplatesKeys } from "../api/query-keys";

export function useOffboardingTemplateDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrOffboardingTemplatesKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => hrOffboardingTemplatesApi.get(uuid as string),
    enabled: Boolean(scopeKey && uuid),
  });
}
