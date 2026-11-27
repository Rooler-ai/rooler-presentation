import { useInfiniteQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { workOrdersListWorkOrders } from "@/shared/api/generated/work-orders/work-orders";
import { workOrdersKeys } from "../api/query-keys";
import { mapApiWorkOrderToRow } from "../model/work-order-row";
import type { WorkOrdersListWorkOrdersParams } from "../model/types";

export type WorkOrdersQueryParams = Omit<WorkOrdersListWorkOrdersParams, "page" | "limit">;

const PAGE_LIMIT = 50;

export function useInfiniteWorkOrdersQuery(
  params: WorkOrdersQueryParams = {},
  options: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey: workOrdersKeys.list(scopeKey, params),
    queryFn: ({ pageParam = 1 }) =>
      workOrdersListWorkOrders({ ...params, page: pageParam as number, limit: PAGE_LIMIT }),
    getNextPageParam: (lastPage) => (lastPage.meta?.has_next ? lastPage.meta.page + 1 : undefined),
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && options.enabled !== false,
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (p) =>
    (p.items ?? []).map(mapApiWorkOrderToRow),
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta?.total ?? 0,
    hasNext: query.hasNextPage,
  };
}
