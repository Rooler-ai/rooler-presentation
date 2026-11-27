/** Query-key factory for Fleet Issues (company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("fleet-issues");

export const fleetIssuesKeys = {
  ...base,
  counts: (scopeKey: QueryScope, params: unknown) => base.sub(scopeKey, "counts", params),
  /**
   * Repair-shop search history for one issue. Deliberately NOT nested under
   * `detail` — searches live on their own endpoint and must survive the issue
   * detail being invalidated by an unrelated inline patch.
   */
  shopSearches: (scopeKey: QueryScope, issueUuid: string) =>
    base.sub(scopeKey, "shop-searches", issueUuid),
};
