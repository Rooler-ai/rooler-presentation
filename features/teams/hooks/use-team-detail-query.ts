"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { teamsApi } from "../api/requests";
import { teamKeys } from "../api/query-keys";

/** One team WITH its `members` — `GET /core/teams/{uuid}`; the list leaves members null. */
export function useTeamDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: teamKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => teamsApi.get(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}
