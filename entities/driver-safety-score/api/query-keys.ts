import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("driver-safety-score");

/**
 * Driver safety score query keys (company-scoped):
 *
 *   all(cid)               → ["driver-safety-score", cid]
 *   detail(cid, driverUuid) → ["driver-safety-score", cid, "detail", driverUuid]
 *
 * One cache per driver, shared by the driver page header and the hired
 * candidate's header; the realtime handler invalidates `all`.
 */
export const driverSafetyScoreKeys = {
  all: base.all,
  detail: (scopeKey: QueryScope, driverUuid: string) => base.detail(scopeKey, driverUuid),
};
