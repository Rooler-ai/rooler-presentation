import type { Dispatch } from "../model/dispatch";
import { buildStatusRank, DEFAULT_STATUS_ORDER, rankOfStatus } from "../model/status-order";

/**
 * Row order without an explicit column sort: by `order` (the user's "Status
 * order" from Table Settings, default = legacy `dispatch-table` priority),
 * unknown statuses last, stable within a status.
 */
export const sortDispatchesByStatusOrder = (
  dispatches: Dispatch[],
  order: readonly string[] = DEFAULT_STATUS_ORDER,
): Dispatch[] => {
  const rank = buildStatusRank(order);
  return [...dispatches].sort(
    (a, b) => rankOfStatus(rank, a.status) - rankOfStatus(rank, b.status),
  );
};
