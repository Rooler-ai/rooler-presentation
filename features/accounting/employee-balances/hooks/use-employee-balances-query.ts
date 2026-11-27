import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import type { EmployeeBalanceRead } from "@/shared/api/generated/models";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { useScopeKey } from "@/shared/tenancy";

import { employeeBalancesApi } from "../api/employee-balances";
import { employeeBalanceKeys } from "../api/query-keys";

const PAGE_SIZE = 50;

/** One employee balance with its payments and schedule (detail page). */
export function useEmployeeBalanceQuery(balanceUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeeBalanceKeys.detail(scopeKey, balanceUuid ?? ""),
    queryFn: () => employeeBalancesApi.get(balanceUuid!),
    enabled: Boolean(scopeKey) && Boolean(balanceUuid),
  });
}

export interface EmployeeBalancesQueryParams {
  /** Unified-envelope JSON filters (from `QueryFilterPanel` rules). */
  filters?: string | null;
  /** Server-side search across the model's declared searchable fields. */
  search?: string | null;
}

/** Employee balances of every status, newest first; a Status rule in the filter panel narrows them. */
export function useInfiniteEmployeeBalancesQuery(params: EmployeeBalancesQueryParams = {}) {
  const scopeKey = useScopeKey();
  const filters = params.filters || undefined;
  const search = params.search?.trim() || undefined;

  const query = useInfiniteQuery({
    queryKey: employeeBalanceKeys.list(scopeKey, { filters, search }),
    queryFn: ({ pageParam = 1 }) =>
      employeeBalancesApi.list({
        ...(filters ? { filters } : {}),
        ...(search ? { search } : {}),
        page: pageParam as number,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows: EmployeeBalanceRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (p) => p.items ?? [],
  );

  return {
    ...query,
    rows,
    hasNext: query.hasNextPage,
    total: query.data?.pages[0]?.meta.total ?? rows.length,
  };
}
