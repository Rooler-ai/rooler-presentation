"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrMeetingsApi } from "../api/requests";
import { hrMeetingsKeys } from "../api/query-keys";

/**
 * Full detail for a single interview (`GET /api/v1/hr/interviews/{uuid}`),
 * backing the meetings detail modal. Disabled until an event is selected.
 */
export function useInterviewQuery(uuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: hrMeetingsKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => hrMeetingsApi.getInterview(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}
