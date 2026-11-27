import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";
import type { SafetyTicketsListCitationsParams } from "@/shared/api/generated/models";

const base = createQueryKeys("safety-citations");

/**
 * Safety › Tickets' query keys. Their own root, not `safetyKeys`: the
 * `citations` realtime area isn't one of the Safety boards' roots yet, so the
 * slice's own handler (`useCitationsRealtime`, area `citations`) and a
 * write's own invalidation refetch everything under `all(scopeKey)`.
 *
 *   all(cid)            → ["safety-citations", cid]
 *   list(cid, params)   → ["safety-citations", cid, "list", params]
 *   detail(cid, uuid)   → ["safety-citations", cid, "detail", uuid]
 *   queryConfig         → `useQueryConfig("safety-citations", …)`'s own key
 */
export const citationKeys = {
  all: base.all,
  lists: base.lists,
  list: (scopeKey: QueryScope, params: Omit<SafetyTicketsListCitationsParams, "page">) =>
    base.list(scopeKey, params),
  detail: (scopeKey: QueryScope, uuid: string) => base.detail(scopeKey, uuid),
};
