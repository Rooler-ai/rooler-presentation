import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Place TanStack Query key factory — public contract.
 */
export const placeKeys = {
  all: (scopeKey: QueryScope) => ["place", scopeKey ?? "none"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    ["place", scopeKey ?? "none", "list", params] as const,
  /** Scoped like the list: a place outside the selection is a 404, not the cached row. */
  detail: (scopeKey: QueryScope, uuid: string) =>
    [...placeKeys.all(scopeKey), "detail", uuid] as const,
};
