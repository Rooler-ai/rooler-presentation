"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrOnboardingApi } from "../api/requests";
import { hrOnboardingKeys } from "../api/query-keys";

/** Top-level counters for the onboarding inbox (active / completed / overdue tasks). */
export function useOnboardingDashboardQuery() {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: hrOnboardingKeys.dashboard(scopeKey),
    queryFn: () => hrOnboardingApi.dashboard(),
    enabled: Boolean(scopeKey),
    staleTime: 60_000,
  });
}
