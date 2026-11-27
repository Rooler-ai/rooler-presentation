import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Vendor TanStack Query key factory — public contract.
 */
export const vendorKeys = {
  all: (scopeKey: QueryScope) => ["vendor", scopeKey ?? "none"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    ["vendor", scopeKey ?? "none", "list", params] as const,
  /** Scoped like the list: a vendor outside the selection is a 404, not the cached row. */
  detail: (scopeKey: QueryScope, uuid: string) =>
    [...vendorKeys.all(scopeKey), "detail", uuid] as const,
};
