import { safetyKeys } from "@/entities/safety";
import type { QueryScope } from "@/shared/api/create-query-keys";

import type { ComplianceGroup, ComplianceScope } from "../model/board";

/**
 * The Compliance board's queries, all under `safetyKeys.area(cid, "compliance")`
 * — the root `useSafetyRealtime` invalidates on `area = "compliance"` and every
 * write here invalidates (with the tab badges, `safetyKeys.summary`).
 */
export const complianceKeys = {
  area: (scopeKey: QueryScope) => safetyKeys.area(scopeKey, "compliance"),
  /** Every `/compliance/items` column list, whatever the scope. */
  lists: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "compliance", "list"),
  /** One board column's pages (`?scope=&group=`, an infinite query). */
  items: (scopeKey: QueryScope, scope: ComplianceScope, group: ComplianceGroup) =>
    safetyKeys.list(scopeKey, "compliance", { scope, group }),
  /** `GET /compliance/summary` — the company-wide overdue count. */
  summary: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "compliance", "summary"),
  /** One item (`GET /compliance/items/{uuid}`) — the item dialog. */
  item: (scopeKey: QueryScope, itemUuid: string) =>
    safetyKeys.sub(scopeKey, "compliance", "item", itemUuid),
  checks: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "compliance", "checks"),
  history: (scopeKey: QueryScope, itemUuid: string) =>
    safetyKeys.sub(scopeKey, "compliance", "history", itemUuid),
  settings: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "compliance", "settings"),
};
