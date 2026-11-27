"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPages } from "@/shared/api/pagination";

import { departmentsApi } from "../api/requests";
import { departmentKeys } from "../api/query-keys";
import type { CompanyMemberRead } from "../model/types";

/**
 * Every company member, drained across pages. Each row carries both the
 * member's `departments` and their `teams` (BAC-383), which is what makes one
 * directory read enough to populate the whole org chart — the alternative,
 * `GET /core/teams/{uuid}` per team for its `members`, is one request per team.
 *
 * Contact fields on these rows stay exposure-gated by the backend; the chart
 * only reads identity, role and presence, none of which is gated.
 */
export function useAllCompanyMembersQuery() {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: departmentKeys.allMembers(scopeKey),
    queryFn: () =>
      fetchAllPages<CompanyMemberRead>((pagination) => departmentsApi.memberDirectory(pagination)),
    enabled: Boolean(scopeKey),
  });
}
