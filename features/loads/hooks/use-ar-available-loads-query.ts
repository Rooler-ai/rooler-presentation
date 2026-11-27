import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";

import { loadsApi } from "../api/loads";
import { loadsKeys } from "../api/query-keys";
import { mapArAvailableLoadToRow, type ArAvailableLoadRow } from "../model/ar-available-load";

export interface ArAvailableLoadsQueryData {
  rows: ArAvailableLoadRow[];
  pagination: {
    currentPage: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
    total: number;
  };
}

export interface UseArAvailableLoadsQueryParams {
  search?: string | null;
  /** Querykit sort clauses, e.g. `"created_at:desc"`. */
  sort?: string | null;
  /** Querykit JSON filter string (e.g. narrow by `broker.uuid`). */
  filters?: string | null;
  limit?: number;
  enabled?: boolean;
}

const buildFilterKey = (params: UseArAvailableLoadsQueryParams): string =>
  [params.search ?? "", params.sort ?? "", params.filters ?? ""].join("|");

/**
 * Infinite paginated list of loads that can be added to an AR batch — backed by
 * `GET /accounting/ar/batches/available-loads` (permission `ar_batch:read`),
 * NOT the general `GET /loads` list.
 *
 * The endpoint returns the lean `ArAvailableLoadRead` (no trip — so no truck,
 * trailer, miles or effective status), so rows come from
 * `mapArAvailableLoadToRow`, not the loads-table mapper.
 */
export function useInfiniteArAvailableLoadsQuery(params: UseArAvailableLoadsQueryParams = {}) {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;
  const filterKey = buildFilterKey(params);
  const queryEnabled =
    params.enabled !== undefined ? Boolean(scopeKey) && params.enabled : Boolean(scopeKey);

  const query = useInfiniteQuery({
    queryKey: loadsKeys.arAvailableInfinite(scopeKey, limit, filterKey),
    queryFn: ({ pageParam }) =>
      loadsApi.listArAvailableLoads({
        page: pageParam as number,
        limit,
        search: params.search,
        sort: params.sort,
        filters: params.filters,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.meta?.has_next ? lastPage.meta.page + 1 : undefined),
    enabled: queryEnabled,
    // Eligibility is decided server-side — completed loads only, and a load
    // leaves the set as soon as someone else attaches it to a batch. The global
    // 60s `staleTime` would serve a stale eligible-load set, so always refetch
    // this picker on mount.
    staleTime: 0,
    refetchOnMount: "always",
  });

  // Map + re-key once per page object; stable identity across appends keeps the
  // table's cell memoization intact (mirrors `useInfiniteLoadsQuery`).
  const rows = useFlattenInfinitePages(query.data?.pages, (page, pageIdx) =>
    (page.items ?? []).map((load, rowIdx) => ({
      ...mapArAvailableLoadToRow(load),
      id: `${load.uuid}:${pageIdx}:${rowIdx}`,
    })),
  );

  const tableData = useMemo<ArAvailableLoadsQueryData | undefined>(() => {
    const pages = query.data?.pages;
    if (!pages?.length) return undefined;
    const meta = pages[pages.length - 1]!.meta;
    return {
      rows,
      pagination: {
        currentPage: meta?.page ?? 1,
        totalPages: meta?.total_pages ?? 0,
        hasNext: meta?.has_next ?? false,
        hasPrev: meta?.has_prev ?? false,
        total: meta?.total ?? 0,
      },
    };
  }, [rows, query.data]);

  return {
    ...query,
    data: tableData,
  };
}
