import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * `GET /vehicle-finance/{finance_uuid}/payments` is keyed by the scope and
 * the finance record — a truck's and a trailer's schedule share the same
 * shape and the same key factory, there is no per-vehicle-type split. Scoped
 * like the vehicle itself: a record outside the selection is a 404.
 */
export const vehicleFinanceScheduleKeys = {
  all: (scopeKey: QueryScope) => ["vehicle-finance", scopeKey ?? "none"] as const,
  schedule: (scopeKey: QueryScope, financeUuid: string) =>
    [...vehicleFinanceScheduleKeys.all(scopeKey), "schedule", financeUuid] as const,
};
