import { safetyKeys } from "@/entities/safety";
import type { QueryScope } from "@/shared/api/create-query-keys";

import type { InspectionsListParams } from "../lib/list-params";

/**
 * The Inspections board's queries, all under `safetyKeys` area `inspections`
 * so `useSafetyRealtime` and every write's `area` invalidation reach them.
 */
export const inspectionBoardKeys = {
  summary: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "inspections", "summary"),
  /** The "Needs attention" queue — the prefix alone (a write's invalidation), or one page set's params. */
  attention: (scopeKey: QueryScope, params?: Record<string, unknown>) =>
    params === undefined
      ? safetyKeys.sub(scopeKey, "inspections", "attention")
      : safetyKeys.sub(scopeKey, "inspections", "attention", params),
  list: (scopeKey: QueryScope, params: InspectionsListParams & { limit: number }) =>
    safetyKeys.list(scopeKey, "inspections", params),
  /** A result pill's row total (`limit=1`, only `meta.total` read). */
  count: (scopeKey: QueryScope, params: InspectionsListParams) =>
    safetyKeys.sub(scopeKey, "inspections", "count", params),
  detail: (scopeKey: QueryScope, uuid: string) => safetyKeys.detail(scopeKey, "inspections", uuid),
  pointsForecast: (scopeKey: QueryScope, days: number) =>
    safetyKeys.sub(scopeKey, "inspections", "points-forecast", days),
  fmcsa: (scopeKey: QueryScope, uuid: string) =>
    safetyKeys.sub(scopeKey, "inspections", "fmcsa", uuid),
  /** "FMCSA data through …" — the carrier sync status, read on this board only. */
  syncStatus: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "inspections", "sync-status"),
};
