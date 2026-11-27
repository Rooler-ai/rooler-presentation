"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { departmentsApi } from "../api/requests";
import { departmentKeys } from "../api/query-keys";

export interface DepartmentsQueryParams {
  search?: string;
  filters?: string;
  sort?: string;
}

const PAGE_LIMIT = 50;

/** Infinite, page-based list of departments flattened into rows. */
export function useInfiniteDepartmentsQuery(params: DepartmentsQueryParams = {}) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: departmentKeys.list(scopeKey, params),
    queryFn: (page) =>
      departmentsApi.list({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    enabled: Boolean(scopeKey),
  });
}
