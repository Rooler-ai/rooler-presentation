/**
 * Dispatcher gross-board query keys — public contract of the feature's
 * performance section (the entity's own keys live at `@/entities/dispatcher`).
 */
import type { QueryScope } from "@/shared/api/create-query-keys";
export const dispatcherGrossKeys = {
  all: (scopeKey: QueryScope) => ["dispatcher-gross", scopeKey ?? "none"] as const,
  /** The KPI strip's `GET /dispatchers/{uuid}/summary` for a range. */
  summary: <TRange>(scopeKey: QueryScope, uuid: string, range: TRange) =>
    ["dispatcher-gross", scopeKey ?? "none", "summary", uuid, range] as const,
  /** The Gross & Net chart's `GET /dispatchers/{uuid}/daily-gross` for a range. */
  daily: <TRange>(scopeKey: QueryScope, uuid: string, range: TRange) =>
    ["dispatcher-gross", scopeKey ?? "none", "daily", uuid, range] as const,
  /** The scoped board widget's `GET /gross-boards` for a range (and a load-number search). */
  board: <TRange>(scopeKey: QueryScope, uuid: string, range: TRange) =>
    ["dispatcher-gross", scopeKey ?? "none", "board", uuid, range] as const,
};
