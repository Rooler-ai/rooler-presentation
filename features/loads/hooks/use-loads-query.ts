import { useMemo } from "react";
import { useInfiniteQuery, useQuery, type UseQueryOptions } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import type {
  Load as ApiLoad,
  LoadsListParams,
  LoadsListResponse,
} from "@/features/loads/model/types";

import { loadsApi } from "../api/loads";
import { loadsKeys } from "../api/query-keys";
import { mapLoadsListResponseToTableData } from "../model/mappers";
import type { LoadsTableQueryData } from "../model/mappers";

export interface UseLoadsQueryParams extends Omit<LoadsListParams, "page" | "limit"> {
  limit?: number;
  /** When set, combined with `scopeKey` for `enabled` (widgets can wait for e.g. `driver_uuid`). */
  enabled?: boolean;
}

/**
 * Build a stable string fingerprint of filter params so TanStack Query can
 * key by value instead of object identity.
 */
const buildFilterKey = (params: UseLoadsQueryParams): string =>
  [params.search ?? "", params.sort ?? "", params.filters ?? "", params.include ?? ""].join("|");

/**
 * Infinite paginated loads query — primary data source for the load-board table.
 */
export function useInfiniteLoadsQuery(params: UseLoadsQueryParams = {}) {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;
  const filterKey = buildFilterKey(params);
  const queryEnabled =
    params.enabled !== undefined ? Boolean(scopeKey) && params.enabled : Boolean(scopeKey);

  const query = useInfiniteQuery({
    queryKey: loadsKeys.infinite(scopeKey, limit, filterKey),
    queryFn: async ({ pageParam }): Promise<LoadsListResponse> =>
      loadsApi.listLoads({
        page: pageParam as number,
        limit,
        search: params.search,
        sort: params.sort,
        filters: params.filters,
        include: params.include,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.has_next ? lastPage.page + 1 : undefined),
    enabled: queryEnabled,
  });

  // Map + re-key once per page object; stable identity across appends keeps the
  // table's cell memoization intact (no full re-render → no scroll freeze).
  const rows = useFlattenInfinitePages(query.data?.pages, (page, pageIdx) =>
    mapLoadsListResponseToTableData(page).rows.map((row, rowIdx) => ({
      ...row,
      id: `${row.uuid}:${pageIdx}:${rowIdx}`,
    })),
  );

  const tableData = useMemo<LoadsTableQueryData | undefined>(() => {
    const pages = query.data?.pages;
    if (!pages?.length) return undefined;
    const lastPage = pages[pages.length - 1]!;
    return {
      rows,
      pagination: {
        currentPage: lastPage.page,
        totalPages: lastPage.total_pages,
        hasNext: lastPage.has_next,
        hasPrev: lastPage.has_prev,
        total: lastPage.total,
      },
    };
  }, [rows, query.data]);

  return {
    ...query,
    data: tableData,
  };
}

/**
 * Single-page loads query — useful for non-virtualised previews/widgets.
 */
export function useLoadsQuery(params: UseLoadsQueryParams & { page?: number } = {}) {
  const scopeKey = useScopeKey();
  const fullParams: LoadsListParams = {
    page: params.page ?? 1,
    limit: params.limit ?? 50,
    search: params.search,
    sort: params.sort,
    filters: params.filters,
    include: params.include,
  };

  const queryEnabled =
    params.enabled !== undefined ? Boolean(scopeKey) && params.enabled : Boolean(scopeKey);

  const query = useQuery({
    queryKey: loadsKeys.list(scopeKey, fullParams),
    queryFn: async (): Promise<LoadsListResponse> => loadsApi.listLoads(fullParams),
    enabled: queryEnabled,
  });

  const tableData = useMemo(
    () => (query.data ? mapLoadsListResponseToTableData(query.data) : undefined),
    [query.data],
  );

  return {
    ...query,
    data: tableData,
  };
}

/**
 * Fetch a single load detail by uuid. Disabled when `loadId` is falsy.
 */
export function useLoadDetailQuery(
  loadId: string | null | undefined,
  options?: Omit<
    UseQueryOptions<ApiLoad, Error, ApiLoad, readonly unknown[]>,
    "queryKey" | "queryFn" | "enabled"
  >,
) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.detail(scopeKey, loadId ?? "none"),
    queryFn: async () => loadsApi.getLoadDetail(loadId as string),
    enabled: Boolean(scopeKey) && Boolean(loadId),
    ...options,
  });
}
