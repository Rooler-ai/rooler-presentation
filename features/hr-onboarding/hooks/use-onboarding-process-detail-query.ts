"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOnboardingApi } from "../api/requests";
import { hrOnboardingKeys } from "../api/query-keys";

export function useOnboardingProcessDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrOnboardingKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => hrOnboardingApi.get(uuid as string),
    enabled: Boolean(scopeKey && uuid),
  });
}
