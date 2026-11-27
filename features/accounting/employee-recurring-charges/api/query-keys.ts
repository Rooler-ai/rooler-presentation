/**
 * Employee recurring charges TanStack Query key factory — public contract of
 * the feature. External code may import only this to invalidate the cache.
 */

import type { QueryScope } from "@/shared/api/create-query-keys";

export const employeeRecurringChargesKeys = {
  all: (scopeKey: QueryScope) =>
    ["accounting", "employee-recurring-charges", scopeKey ?? "none"] as const,
  lists: (scopeKey: QueryScope) => [...employeeRecurringChargesKeys.all(scopeKey), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...employeeRecurringChargesKeys.lists(scopeKey), params] as const,
  /** Scoped like the list: a charge outside the selection is a 404, not the cached row. */
  detail: (scopeKey: QueryScope, chargeUuid: string) =>
    [...employeeRecurringChargesKeys.all(scopeKey), "detail", chargeUuid] as const,
};
