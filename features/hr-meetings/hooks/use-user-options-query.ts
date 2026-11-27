"use client";

import { useQuery } from "@tanstack/react-query";

import { memberLabel } from "@/entities/member";
import { useScopeKey } from "@/shared/tenancy";

import { hrMeetingsApi } from "../api/requests";
import { hrMeetingsKeys } from "../api/query-keys";

/**
 * `{ value: uuid, label }` options for the interviewer picker, from `/core/users`
 * — the organization's active members (org-wide; `?company=` does not narrow them).
 */
export function useUserOptionsQuery(enabled: boolean) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: hrMeetingsKeys.userOptions(scopeKey),
    queryFn: () => hrMeetingsApi.listUsers(1, 100),
    enabled: Boolean(scopeKey) && enabled,
    staleTime: 60_000,
  });

  const options = (query.data?.items ?? []).map((u) => ({ value: u.uuid, label: memberLabel(u) }));

  return { ...query, options };
}
