/**
 * Work Orders TanStack Query key factory — public contract.
 *
 * External code may import only this module to invalidate the feature's cache
 * without pulling in UI or hooks.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("work-orders");

export const workOrdersKeys = {
  ...base,
  /**
   * The fleet-wide line-item list (BAC-329). Under the same `all` scope, so a
   * work order mutation's blanket invalidation refreshes it too — a line edited
   * on a WO changes what this list shows.
   */
  lineItems: <TParams>(scopeKey: QueryScope, params: TParams) =>
    base.sub(scopeKey, "line-items", params),
  /**
   * One work order's own line items (the detail page), distinct from
   * `.lineItems` (the fleet-wide tab, keyed by filter params) so the two
   * never collide. Still under `all`, so it's swept by the same blanket
   * invalidation.
   */
  detailLineItems: (scopeKey: QueryScope, workOrderUuid: string) =>
    base.sub(scopeKey, "detail-line-items", workOrderUuid),
  /** The Activity tab's event log, under the same `all` scope so a write refreshes it. */
  activity: (scopeKey: QueryScope, workOrderUuid: string) =>
    base.sub(scopeKey, "activity", workOrderUuid),
  /** The work order's payments to the shop (BAC-522), under `all` so a write refreshes them. */
  payments: (scopeKey: QueryScope, workOrderUuid: string) =>
    base.sub(scopeKey, "payments", workOrderUuid),
  /** The bills the work order is on (BAC-522): the linked one and the vendor-share ones. */
  bills: (scopeKey: QueryScope, workOrderUuid: string) =>
    base.sub(scopeKey, "bills", workOrderUuid),
  /** The Link bill dialog's search over `GET /accounting/bills`. */
  billOptions: <TParams>(scopeKey: QueryScope, params: TParams) =>
    base.sub(scopeKey, "bill-options", params),
  /** The board's status strip (`GET /fleet/work-orders/summary`), per filter set. */
  summary: (scopeKey: QueryScope, filterKey: string) => base.sub(scopeKey, "summary", filterKey),
};
