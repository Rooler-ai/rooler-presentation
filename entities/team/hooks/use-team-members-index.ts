"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPages } from "@/shared/api/pagination";

import { teamEntityApi } from "../api/requests";
import { teamEntityKeys } from "../api/query-keys";
import { indexMembersByTeam } from "../lib/members-by-team";
import type { CompanyMemberRead, TeamMember } from "../model/types";

const EMPTY_ROSTER: readonly TeamMember[] = [];

/**
 * Team uuid → members for the whole company, from one drained read of the
 * member directory (`/core/departments/members`, each row carries `teams[]`).
 * A team LIST row leaves `members` null, so this is what an avatar group in a
 * table reads instead of one detail request per team — and per row.
 *
 * `select` is a module-level function so TanStack memoises the derived Map
 * against the raw rows rather than rebuilding it every render.
 */
export function useTeamMembersIndex() {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: teamEntityKeys.membersIndex(scopeKey),
    queryFn: () =>
      fetchAllPages<CompanyMemberRead>((pagination) => teamEntityApi.memberDirectory(pagination)),
    enabled: Boolean(scopeKey),
    staleTime: 60_000,
    select: indexMembersByTeam,
  });
}

/** One team's roster off the shared index; empty while loading or for an unknown team. */
export function useTeamMembers(teamUuid: string | null | undefined) {
  const query = useTeamMembersIndex();
  const members = (teamUuid && query.data?.get(teamUuid)) || EMPTY_ROSTER;
  return { members, isLoading: query.isLoading };
}
