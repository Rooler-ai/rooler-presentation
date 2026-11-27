"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrMeetingsApi } from "../api/requests";
import { hrMeetingsKeys } from "../api/query-keys";

/** `{ value: uuid, label: full_name }` options for the new-meeting candidate picker. */
export function useCandidateOptionsQuery(enabled: boolean) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: hrMeetingsKeys.candidateOptions(scopeKey),
    queryFn: () => hrMeetingsApi.listCandidates({ page: 1, limit: 100 }),
    enabled: Boolean(scopeKey) && enabled,
    staleTime: 60_000,
  });

  const options = (query.data?.items ?? []).map((c) => ({ value: c.uuid, label: c.full_name }));

  return { ...query, options };
}
