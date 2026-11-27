import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Broker TanStack Query key factory — public contract.
 */
export const brokerKeys = {
  all: (scopeKey: QueryScope) => ["broker", scopeKey ?? "none"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    ["broker", scopeKey ?? "none", "list", params] as const,
  /** Scoped like the list: a broker outside the selection is a 404, not the cached row. */
  detail: (scopeKey: QueryScope, uuid: string) =>
    [...brokerKeys.all(scopeKey), "detail", uuid] as const,
};
