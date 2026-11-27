import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Data-export TanStack Query key factory. The table registry answers for the
 * companies the request carries, so it is scoped. Jobs are followed by the
 * task card (not a query) under their own companies — see `getExportJob`.
 */
export const exportKeys = {
  all: (scopeKey: QueryScope) => ["exports", scopeKey ?? "none"] as const,
  tables: (scopeKey: QueryScope) => [...exportKeys.all(scopeKey), "tables"] as const,
  jobs: (scopeKey: QueryScope) => [...exportKeys.all(scopeKey), "jobs"] as const,
};
