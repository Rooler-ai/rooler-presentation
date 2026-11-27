import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("driver-behavioral-score");

/**
 * Driver behavioral score and review keys (scope-keyed, ADR 0007):
 *
 *   all(scope)                  → ["driver-behavioral-score", scope]
 *   detail(scope, driverUuid)   → [..., "detail", driverUuid]       GET /drivers/{uuid}/behavioral-score
 *   reviews(scope, driverUuid)  → [..., "reviews", driverUuid]      GET /drivers/{uuid}/reviews
 *
 * A new review invalidates both of the driver's keys: "easy to work with"
 * is built from the reviews.
 */
export const driverBehavioralScoreKeys = {
  all: base.all,
  detail: (scopeKey: QueryScope, driverUuid: string) => base.detail(scopeKey, driverUuid),
  reviews: (scopeKey: QueryScope, driverUuid: string) => base.sub(scopeKey, "reviews", driverUuid),
};
