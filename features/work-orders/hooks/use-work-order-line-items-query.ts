import { useInfiniteQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { workOrdersListLineItems } from "@/shared/api/generated/work-orders/work-orders";
import { workOrdersKeys } from "../api/query-keys";
import { mapApiLineItemToRow } from "../model/work-order-line-item-row";
import type { WorkOrdersListLineItemsParams } from "../model/types";

export type WorkOrderLineItemsQueryParams = Omit<WorkOrdersListLineItemsParams, "page" | "limit">;

const PAGE_LIMIT = 50;

/**
 * The fleet-wide parts/labor list (BAC-329). Mirrors the work-orders query —
 * same page size, same `meta.has_next` paging.
 *
 * The envelope also carries `totals` (BAC-329 §5), summed over the whole
 * filtered set. Nothing reads it: the table draws no totals row, since no
 * page-level list in this app does. Surface it here if that ever changes.
 */
export function useInfiniteWorkOrderLineItemsQuery(
  params: WorkOrderLineItemsQueryParams = {},
  options: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey: workOrdersKeys.lineItems(scopeKey, params),
    queryFn: ({ pageParam = 1 }) =>
      workOrdersListLineItems({ ...params, page: pageParam as number, limit: PAGE_LIMIT }),
    getNextPageParam: (lastPage) => (lastPage.meta?.has_next ? lastPage.meta.page + 1 : undefined),
    initialPageParam: 1,
    enabled: Boolean(scopeKey) && options.enabled !== false,
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (p) =>
    (p.items ?? []).map(mapApiLineItemToRow),
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta?.total ?? 0,
    hasNext: query.hasNextPage,
  };
}
