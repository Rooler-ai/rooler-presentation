"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrCandidatesApi } from "../api/requests";
import { hrCandidatesKeys } from "../api/query-keys";

/**
 * Interviews for a single candidate. The backend filter API takes a JSON object
 * in the `filters` query param — we scope by the candidate's uuid; ascending so
 * the section can lead with the nearest upcoming meeting (it re-partitions
 * past ones below).
 */
export function useCandidateInterviewsQuery(uuid: string | undefined) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: hrCandidatesKeys.interviews(scopeKey, uuid ?? ""),
    queryFn: () =>
      hrCandidatesApi.listInterviews({
        filters: JSON.stringify({ "candidate.uuid": { $eq: uuid } }),
        sort: "scheduled_at:asc",
        page: 1,
        limit: 20,
      }),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}
