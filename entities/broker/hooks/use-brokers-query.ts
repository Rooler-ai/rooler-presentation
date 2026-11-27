import { useMemo } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { brokerApi } from "@/entities/broker";
import type { BrokersListParams } from "@/entities/broker";
import { brokerKeys } from "@/entities/broker";
import { mapApiBrokerToRow } from "@/entities/broker";

export type BrokersQueryParams = BrokersListParams;

export function useInfiniteBrokersQuery(params: BrokersQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey: brokerKeys.list(scopeKey, params),
    queryFn: ({ pageParam = 1 }) =>
      brokerApi.listBrokers({ ...params, page: pageParam as number, limit: 50 }),
    getNextPageParam: (lastPage) =>
      lastPage.meta && lastPage.meta.page < lastPage.meta.total_pages
        ? lastPage.meta.page + 1
        : undefined,
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (p) =>
    (p.items ?? []).map(mapApiBrokerToRow),
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta?.total ?? 0,
    hasNext: query.hasNextPage,
  };
}

export function useBrokersQuery(params: BrokersQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: brokerKeys.list(scopeKey, params),
    queryFn: () => brokerApi.listBrokers(params),
    enabled: Boolean(scopeKey),
  });

  const rows = useMemo(() => query.data?.items?.map(mapApiBrokerToRow) ?? [], [query.data]);

  return { ...query, rows, total: query.data?.meta?.total ?? 0 };
}
