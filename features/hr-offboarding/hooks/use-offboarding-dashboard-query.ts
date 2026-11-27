"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOffboardingApi } from "../api/requests";
import { hrOffboardingKeys } from "../api/query-keys";

/** Top-level counters for the offboarding inbox (active / completed / overdue tasks). */
export function useOffboardingDashboardQuery() {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrOffboardingKeys.dashboard(scopeKey),
    queryFn: () => hrOffboardingApi.dashboard(),
    enabled: Boolean(scopeKey),
    staleTime: 60_000,
  });
}
