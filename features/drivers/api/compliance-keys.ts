import type { QueryScope } from "@/shared/api/create-query-keys";

export const complianceKeys = {
  all: (scopeKey: QueryScope) => ["compliance", scopeKey ?? "none"] as const,

  driver: (scopeKey: QueryScope, driverUuid: string) =>
    [...complianceKeys.all(scopeKey), "driver", driverUuid] as const,
};
