import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("carrier-safety");

/** Every read about one carrier sits under this prefix — invalidate it to refresh the page. */
const carrier = (scopeKey: QueryScope, dotNumber: string) =>
  base.sub(scopeKey, "carrier", dotNumber);

/**
 * `dotNumber` is always the digits-only form (`normalizeDot`) so `USDOT 54283`
 * and `0054283` share one cache entry. The watchlist uses the base `lists` /
 * `list` keys.
 */
export const carrierSafetyKeys = {
  ...base,
  search: <TParams>(scopeKey: QueryScope, params: TParams) => base.sub(scopeKey, "search", params),
  /** `companyUuid` = the `company_uuid` sent (null when the page's one company is implied). */
  mine: (scopeKey: QueryScope, companyUuid: string | null) =>
    base.sub(scopeKey, "mine", companyUuid),
  syncStatus: (scopeKey: QueryScope) => base.sub(scopeKey, "sync-status"),
  carrier,
  profile: (scopeKey: QueryScope, dot: string) => [...carrier(scopeKey, dot), "profile"] as const,
  safety: (scopeKey: QueryScope, dot: string) => [...carrier(scopeKey, dot), "safety"] as const,
  authorityHistory: (scopeKey: QueryScope, dot: string) =>
    [...carrier(scopeKey, dot), "authority-history"] as const,
  insurance: (scopeKey: QueryScope, dot: string) =>
    [...carrier(scopeKey, dot), "insurance"] as const,
  processAgents: (scopeKey: QueryScope, dot: string) =>
    [...carrier(scopeKey, dot), "process-agents"] as const,
  inspections: <TParams>(scopeKey: QueryScope, dot: string, params: TParams) =>
    [...carrier(scopeKey, dot), "inspections", params] as const,
  crashes: <TParams>(scopeKey: QueryScope, dot: string, params: TParams) =>
    [...carrier(scopeKey, dot), "crashes", params] as const,
  equipment: <TParams>(scopeKey: QueryScope, dot: string, params: TParams) =>
    [...carrier(scopeKey, dot), "equipment", params] as const,
  equipmentUnit: (scopeKey: QueryScope, dot: string, vin: string) =>
    [...carrier(scopeKey, dot), "equipment-unit", vin] as const,
  sms: (scopeKey: QueryScope, dot: string) => [...carrier(scopeKey, dot), "sms"] as const,
  associations: (scopeKey: QueryScope, dot: string) =>
    [...carrier(scopeKey, dot), "associations"] as const,
  // Prefixes (no params) so a watch change can refresh every page of them.
  changesAll: (scopeKey: QueryScope, dot: string) =>
    [...carrier(scopeKey, dot), "changes"] as const,
  changes: <TParams>(scopeKey: QueryScope, dot: string, params: TParams) =>
    [...carrier(scopeKey, dot), "changes", params] as const,
  activityAll: (scopeKey: QueryScope, dot: string) =>
    [...carrier(scopeKey, dot), "activity"] as const,
  activity: <TParams>(scopeKey: QueryScope, dot: string, params: TParams) =>
    [...carrier(scopeKey, dot), "activity", params] as const,
  riskFactors: (scopeKey: QueryScope, dot: string) =>
    [...carrier(scopeKey, dot), "risk-factors"] as const,
  mcs150Signals: (scopeKey: QueryScope, dot: string) =>
    [...carrier(scopeKey, dot), "mcs150-signals"] as const,
  inspectionMap: <TParams>(scopeKey: QueryScope, dot: string, params: TParams) =>
    [...carrier(scopeKey, dot), "inspection-map", params] as const,
  shippers: <TParams>(scopeKey: QueryScope, dot: string, params: TParams) =>
    [...carrier(scopeKey, dot), "shippers", params] as const,
  violationCategories: <TParams>(scopeKey: QueryScope, dot: string, params: TParams) =>
    [...carrier(scopeKey, dot), "violation-categories", params] as const,
};
