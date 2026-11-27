import type { ScopeKey } from "@/shared/tenancy";

/**
 * Query keys of the vehicle "service views" — the Daily miles chart markers
 * (`/fleet/maintenance-analytics`) and the Service & repair history rail
 * (`/trucks/{uuid}/service-history`). They live in `shared` because the data
 * is DERIVED from work orders and maintenance records: the feature mutations
 * that edit those (features/work-orders, features/fleet-maintenance) must
 * invalidate these views without importing the widgets that render them.
 * Keyed on the page's scope (`useScopeKey()`), like every scoped factory.
 */
export const maintenanceAnalyticsKeys = {
  all: (scopeKey: ScopeKey) => ["maintenance-analytics", scopeKey] as const,
  vehicle: (scopeKey: ScopeKey, vehicleType: string, vehicleUuid: string) =>
    ["maintenance-analytics", scopeKey, vehicleType, vehicleUuid] as const,
};

export const serviceHistoryKeys = {
  all: (scopeKey: ScopeKey) => ["service-history", scopeKey] as const,
  truck: (scopeKey: ScopeKey, truckUuid: string) =>
    ["service-history", scopeKey, truckUuid] as const,
};
