"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOffboardingApi } from "../api/requests";
import { hrOffboardingKeys } from "../api/query-keys";

export function useOffboardingProcessDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrOffboardingKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => hrOffboardingApi.get(uuid as string),
    enabled: Boolean(scopeKey && uuid),
  });
}
