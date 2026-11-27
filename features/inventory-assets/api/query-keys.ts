/**
 * Inventory assets TanStack Query key factory — public contract. Everything
 * sits under `all(scopeKey)`, so one invalidation after a write (create, edit,
 * assign, return, move, status, signature) refreshes the lists, the per-type
 * figures and every asset's history together.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("inventory-assets");

export const inventoryAssetKeys = {
  ...base,
  /** One asset's stints, newest first (`GET /inventory-assets/{uuid}/history`). */
  history: (scopeKey: QueryScope, assetUuid: string) => base.sub(scopeKey, "history", assetUuid),
  /**
   * The per-type figures (count, on a unit, in stock, value) read off the whole
   * list — one key per search / filter set (`useInventoryTypeSummaryQuery`).
   */
  summary: <TParams>(scopeKey: QueryScope, params: TParams) =>
    base.sub(scopeKey, "summary", params),
  /**
   * Drivers' lost / damaged reports (`GET /inventory-assets/reports`), one key
   * per filter set — under `all`, so an asset's action refreshes them too.
   */
  reports: <TParams>(scopeKey: QueryScope, params: TParams) =>
    base.sub(scopeKey, "reports", params),
};
