/**
 * Recurring deductions TanStack Query key factory — public contract of the
 * feature. External code may import only this to invalidate the cache.
 */

import type { QueryScope } from "@/shared/api/create-query-keys";
export const recurringChargesKeys = {
  all: (scopeKey: QueryScope) => ["accounting", "recurring-charges", scopeKey ?? "none"] as const,
  lists: (scopeKey: QueryScope) => [...recurringChargesKeys.all(scopeKey), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...recurringChargesKeys.lists(scopeKey), params] as const,
  /** Scoped like the list: a charge outside the selection is a 404, not the cached row. */
  detail: (scopeKey: QueryScope, recUuid: string) =>
    [...recurringChargesKeys.all(scopeKey), "detail", recUuid] as const,
  /** Scheduled company payments a vehicle-targeted charge has produced. */
  payments: (scopeKey: QueryScope, recUuid: string) =>
    [...recurringChargesKeys.all(scopeKey), "payments", recUuid] as const,
  /** Who already holds an active charge of a financial type (the create form's pre-check). */
  enrolled: (scopeKey: QueryScope, financialTypeUuid: string) =>
    [...recurringChargesKeys.all(scopeKey), "enrolled", financialTypeUuid] as const,
  /** Drivers selectable in the create form. */
  driverOptions: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...recurringChargesKeys.all(scopeKey), "driver-options", params] as const,
};
