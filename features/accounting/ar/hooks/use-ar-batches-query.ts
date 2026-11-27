import { useInfiniteQuery, useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import {
  accountingArBatchesListBatches,
  accountingArBatchesGetBatch,
} from "@/shared/api/generated/accounting-—-ar-batches/accounting-—-ar-batches";
import { arBatchesKeys } from "../api/query-keys";
import type {
  AccountingArBatchesListBatchesParams,
  PageArBatchSummaryRead,
} from "@/shared/api/generated/models";
import { mapArBatchToRow, type ArBatchRow } from "../model/ar-batch";

export type ArBatchesQueryParams = AccountingArBatchesListBatchesParams;

export type UseArBatchesQueryOptions = Pick<
  UseQueryOptions<PageArBatchSummaryRead>,
  "refetchInterval"
>;

export const useArBatchesQuery = (
  params: ArBatchesQueryParams = {},
  options?: UseArBatchesQueryOptions,
) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: arBatchesKeys.list(scopeKey, params),
    queryFn: () => accountingArBatchesListBatches(params),
    enabled: Boolean(scopeKey),
    refetchInterval: options?.refetchInterval,
  });
};

export const useInfiniteArBatchesQuery = (params: Omit<ArBatchesQueryParams, "page"> = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  const query = useInfiniteQuery({
    queryKey: arBatchesKeys.list(scopeKey, { ...params, limit }),
    queryFn: ({ pageParam = 1 }) =>
      accountingArBatchesListBatches({
        ...params,
        page: pageParam as number,
        limit,
      }),
    getNextPageParam: (lastPage) => {
      const loaded = lastPage.meta.page * lastPage.meta.limit;
      return loaded < lastPage.meta.total ? lastPage.meta.page + 1 : undefined;
    },
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows: ArBatchRow[] = useFlattenInfinitePages(query.data?.pages, (page) =>
    (page.items ?? []).map(mapArBatchToRow),
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta.total ?? 0,
  };
};

/**
 * The supplement batches opened against `parentBatchUuid` — the loads that arrived
 * after the parent was already with the factor. Empty for ordinary batches.
 */
export const useArBatchSupplementsQuery = (
  parentBatchUuid: string | null | undefined,
  opts?: { enabled?: boolean },
) => {
  const scopeKey = useScopeKey();
  const params: ArBatchesQueryParams = {
    filters: JSON.stringify({ "parent_batch.uuid": { $eq: parentBatchUuid } }),
    sort: "created_at:desc",
    limit: 100,
  };
  const baseEnabled = Boolean(scopeKey) && Boolean(parentBatchUuid);

  return useQuery({
    queryKey: arBatchesKeys.list(scopeKey, params),
    queryFn: () => accountingArBatchesListBatches(params),
    enabled: opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled,
  });
};

export type UseArBatchQueryOptions = {
  enabled?: boolean;
};

export const useArBatchQuery = (batchUuid: string | null, opts?: UseArBatchQueryOptions) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(scopeKey) && Boolean(batchUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: arBatchesKeys.detail(scopeKey, batchUuid ?? ""),
    queryFn: () => accountingArBatchesGetBatch(batchUuid!),
    enabled,
  });
};
