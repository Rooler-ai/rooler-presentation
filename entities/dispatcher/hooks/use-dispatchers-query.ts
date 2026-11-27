import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";

import { dispatchersApi, type DispatchersListParams } from "../api/dispatcher-requests";
import { dispatcherKeys } from "../api/query-keys";
import { mapApiDispatcherToRow } from "../model/dispatcher";

export type DispatchersQueryParams = DispatchersListParams;

const PAGE_SIZE = 50;

/** Infinite list — for the dispatchers table. */
export function useInfiniteDispatchersQuery(params: DispatchersQueryParams = {}) {
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey: dispatcherKeys.list(scopeKey, params),
    queryFn: ({ pageParam = 1 }) =>
      dispatchersApi.listDispatchers({ ...params, page: pageParam as number, limit: PAGE_SIZE }),
    getNextPageParam: (lastPage) => (lastPage.meta?.has_next ? lastPage.meta.page + 1 : undefined),
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (p) =>
    (p.items ?? []).map(mapApiDispatcherToRow),
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta?.total ?? 0,
    hasNext: query.hasNextPage,
  };
}

/** One dispatcher — the detail page and any uuid→name lookup. */
export function useDispatcherDetailQuery(uuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: dispatcherKeys.detail(scopeKey, uuid ?? "none"),
    queryFn: () => dispatchersApi.getDispatcherDetail(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}
