import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { workOrdersListLineItems } from "@/shared/api/generated/work-orders/work-orders";

import { workOrdersKeys } from "../api/query-keys";

/**
 * One work order's own line items — `GET /fleet/work-order-line-items`
 * (the only route that carries them, since `WorkOrderDetail` no longer embeds
 * them), filtered down to this work order. A plain (non-infinite) query: the
 * endpoint's own `limit` cap (100) already exceeds any real work order's
 * line-item count.
 *
 * Filters on `work_order.work_order_number`, not `work_order.uuid` — the
 * latter looked like the obvious choice (mirrors `work_order.driver.uuid` /
 * `work_order.truck.uuid`, both declared filter keys on this endpoint) but
 * the live backend 400s on it: "Unknown or disallowed filter field."
 * `work_order.work_order_number` is confirmed declared — it's in the fleet
 * "WO Line Items" tab's own filter-panel label map, so it's proven to work.
 * `work_order_number` is auto-stamped on insert and effectively always
 * present, but if it's ever missing for a given WO, `enabled` holds the
 * query rather than firing a request that can't be scoped correctly.
 */
export function useWorkOrderDetailLineItemsQuery(
  workOrderUuid: string | null,
  workOrderNumber: string | null | undefined,
) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: workOrdersKeys.detailLineItems(scopeKey, workOrderUuid ?? ""),
    queryFn: () =>
      workOrdersListLineItems({
        filters: JSON.stringify({ "work_order.work_order_number": { $eq: workOrderNumber } }),
        limit: 100,
      }),
    // The number is unique per company only, and the page works under several:
    // without this a namesake's rows show here and — the editor sends its full
    // row set, the PATCH replaces — get written into this work order on Save.
    select: (page) => (page.items ?? []).filter((item) => item.work_order_uuid === workOrderUuid),
    enabled: Boolean(scopeKey) && Boolean(workOrderUuid) && Boolean(workOrderNumber),
  });
}
