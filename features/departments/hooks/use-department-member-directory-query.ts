"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { departmentsApi } from "../api/requests";
import { departmentKeys } from "../api/query-keys";

export interface DepartmentMemberDirectoryQueryParams {
  search?: string;
  filters?: string;
  sort?: string;
  /** `false` parks the read — e.g. a dialog that is closed and has no filter yet. */
  enabled?: boolean;
}

const PAGE_LIMIT = 50;

/**
 * Infinite, page-based directory of all company members — `GET
 * /api/v1/core/departments/members`. Each row is annotated with the member's
 * departments. Drives the General → Department page.
 */
export function useInfiniteDepartmentMemberDirectoryQuery({
  enabled = true,
  ...params
}: DepartmentMemberDirectoryQueryParams = {}) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: departmentKeys.memberDirectory(scopeKey, params),
    queryFn: (page) =>
      departmentsApi.memberDirectory({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    enabled: enabled && Boolean(scopeKey),
  });
}
