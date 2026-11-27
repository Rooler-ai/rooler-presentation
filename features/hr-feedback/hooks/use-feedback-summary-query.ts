"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrFeedbackApi } from "../api/requests";
import { hrFeedbackKeys } from "../api/query-keys";

/**
 * Aggregate feedback counts (overall + by department + by member). Computed at
 * read time on the backend — fetched alongside the list so the summary strip
 * stays in sync.
 */
export function useFeedbackSummaryQuery() {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: hrFeedbackKeys.summary(scopeKey),
    queryFn: () => hrFeedbackApi.summary(),
    enabled: Boolean(scopeKey),
    staleTime: 60_000,
  });
}
