import type { QueryKey } from "@tanstack/react-query";

import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * What an insurance change makes stale outside this slice: the truck and
 * trailer insurance cards and the compliance items. Raw `[scope, scopeKey, …]`
 * prefixes because FSD forbids importing the trucks / trailers / compliance
 * slices' key factories; they mirror `trucksKeys.sub(scopeKey,
 * "insurance-coverages", …)`, `trailersKeys.sub(scopeKey, "insurance-coverages", …)`
 * and `createQueryKeys("compliance").all(scopeKey)`.
 */
export function outsideInsuranceKeys(scopeKey: QueryScope): QueryKey[] {
  const companyKey = scopeKey ?? "none";
  return [
    ["trucks", companyKey, "insurance-coverages"],
    ["trailers", companyKey, "insurance-coverages"],
    ["compliance", companyKey],
  ];
}
