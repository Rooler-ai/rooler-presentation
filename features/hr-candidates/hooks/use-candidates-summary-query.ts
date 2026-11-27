"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrCandidatesKeys } from "../api/query-keys";
import { hrCandidatesApi } from "../api/requests";

export interface CandidatesSummaryParams {
  /** The toolbar's search (debounced). */
  search?: string;
  /** The toolbar's recruiter / source filters, as the list's `filters` JSON. */
  filters?: string;
}

/**
 * `GET /hr/candidates/summary` — the five KPI tiles over the Candidates board
 * (BAC-524), counted over exactly the rows the list returns for the toolbar's
 * search and filters, never a page. Under the hr-candidates root, so every
 * candidate write refreshes it; the previous counts stay up while a filter
 * change refetches.
 */
export function useCandidatesSummaryQuery({ search, filters }: CandidatesSummaryParams) {
  const scopeKey = useScopeKey();
  const params = { search: search || undefined, filters: filters || undefined };
  return useQuery({
    queryKey: hrCandidatesKeys.summary(scopeKey, params),
    queryFn: () => hrCandidatesApi.summary(params),
    enabled: Boolean(scopeKey),
    placeholderData: keepPreviousData,
    // The clock moves `over_time_limit` and some viewers get no realtime signal
    // (`useCandidatesBoardRealtime`): a stale read refetches when the window regains focus.
    refetchOnWindowFocus: true,
  });
}
