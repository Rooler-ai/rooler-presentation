"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPages } from "@/shared/api/pagination";

import { teamsApi } from "../api/requests";
import { teamKeys } from "../api/query-keys";
import type { TeamRead } from "../model/types";

/**
 * Every team of one department (`filters` on `department.uuid`), drained — a
 * department holds a handful of teams, so the detail drawer lists them whole
 * rather than paging. Rows leave `members` null; the avatar group reads the
 * roster off the entity-level members index instead.
 */
export function useDepartmentTeamsQuery(departmentUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: teamKeys.sub(scopeKey, "by-department", departmentUuid ?? ""),
    queryFn: () =>
      fetchAllPages<TeamRead>((pagination) =>
        teamsApi.list({
          ...pagination,
          filters: JSON.stringify({ "department.uuid": { $eq: departmentUuid } }),
          sort: "name:asc",
        }),
      ),
    enabled: Boolean(scopeKey) && Boolean(departmentUuid),
  });
}
