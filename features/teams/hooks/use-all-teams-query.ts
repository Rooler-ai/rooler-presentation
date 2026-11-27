"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPages } from "@/shared/api/pagination";

import { teamsApi } from "../api/requests";
import { teamKeys } from "../api/query-keys";
import type { TeamRead } from "../model/types";

/**
 * Every team in the company, drained across pages.
 *
 * The org chart needs the whole roster at once to group teams under their
 * departments, and `limit` is capped server-side (teams clamp at 200, other
 * lists at 100), so a single big request is never "all rows" — hence the
 * drain. Rows carry `department` and `members_count`; `members` is null on a
 * list row and is deliberately not backfilled per team (that would be one
 * request per team) — membership comes from the member directory instead.
 */
export function useAllTeamsQuery() {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: teamKeys.allTeams(scopeKey),
    queryFn: () => fetchAllPages<TeamRead>((pagination) => teamsApi.list(pagination)),
    enabled: Boolean(scopeKey),
  });
}
