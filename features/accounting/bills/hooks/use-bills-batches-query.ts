import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import type { BillsBatchStatus } from "@/shared/api/generated/models";
import { mergeFiltersJson } from "@/shared/ui/query-filters";
import { billsBatchesApi, type BillsBatchesListParams } from "../api/bills-requests";
import { billsBatchesKeys } from "../api/query-keys";
import { mapBillsBatchToRow } from "../model/bills-batch";

/** Domain-shaped params used by call sites — `status` is translated into the
 * generic `filters` envelope before hitting the generated client. `filters`
 * is also accepted as a pass-through so the QueryFilterPanel can add rules
 * (panel wins on key conflict). */
export type BillsBatchesQueryParams = Omit<BillsBatchesListParams, "filters"> & {
  status?: BillsBatchStatus | null;
  filters?: string | null;
  /** Hold the request until the caller knows what to ask for (e.g. a runtime
   * query-config confirming a scope filter is supported). Defaults to on. */
  enabled?: boolean;
};

const PAGE_SIZE = 50;

const buildBillsBatchFilters = (params: BillsBatchesQueryParams): string | undefined => {
  const filters: Record<string, { $eq: string }> = {};
  if (params.status) filters.status = { $eq: params.status };
  return Object.keys(filters).length ? JSON.stringify(filters) : undefined;
};

const toListParams = (params: BillsBatchesQueryParams): BillsBatchesListParams => {
  const { status: _status, filters: externalFilters, enabled: _enabled, ...rest } = params;
  void _status;
  void _enabled;
  const internal = buildBillsBatchFilters(params);
  const filters = mergeFiltersJson(internal, externalFilters);
  return filters ? { ...rest, filters } : rest;
};

/** Infinite list of bill batches — one batch spans several vendors, so no per-row vendor to join. */
export function useInfiniteBillsBatchesQuery(params: BillsBatchesQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey: billsBatchesKeys.list(scopeKey, params),
    queryFn: ({ pageParam = 1 }) =>
      billsBatchesApi.list({
        ...toListParams(params),
        page: pageParam as number,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && params.enabled !== false,
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (p) =>
    (p.items ?? []).map(mapBillsBatchToRow),
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta.total ?? 0,
    hasNext: query.hasNextPage,
  };
}

export function useBillsBatchQuery(batchUuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: billsBatchesKeys.detail(scopeKey, batchUuid ?? ""),
    queryFn: () => billsBatchesApi.get(batchUuid!),
    enabled: Boolean(scopeKey) && Boolean(batchUuid),
  });
}
