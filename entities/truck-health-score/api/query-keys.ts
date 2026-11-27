import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const health = createQueryKeys("truck-health-score");
const unit = createQueryKeys("unit-score");

/**
 * Truck health and unit score keys (scope-keyed, ADR 0007):
 *
 *   truckHealthScoreKeys.detail(scope, truckUuid) → ["truck-health-score", scope, "detail", truckUuid]
 *   unitScoreKeys.detail(scope, truckUuid)        → ["unit-score", scope, "detail", truckUuid]
 *
 * No realtime event refetches them: truck health is computed on every read,
 * the unit score is read from the nightly run.
 */
export const truckHealthScoreKeys = {
  all: health.all,
  detail: (scopeKey: QueryScope, truckUuid: string) => health.detail(scopeKey, truckUuid),
};

export const unitScoreKeys = {
  all: unit.all,
  detail: (scopeKey: QueryScope, truckUuid: string) => unit.detail(scopeKey, truckUuid),
};
