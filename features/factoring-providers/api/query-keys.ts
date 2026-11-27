/**
 * Factoring providers TanStack Query key factory.
 */
import type { QueryScope } from "@/shared/api/create-query-keys";
export const factoringProvidersKeys = {
  all: (scopeKey: QueryScope) => ["factoring-providers", scopeKey ?? "none"] as const,
  lists: (scopeKey: QueryScope) => [...factoringProvidersKeys.all(scopeKey), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...factoringProvidersKeys.lists(scopeKey), params] as const,
  /** Scoped like the list: a provider outside the selection is a 404, not the cached row. */
  detail: (scopeKey: QueryScope, providerUuid: string) =>
    [...factoringProvidersKeys.all(scopeKey), "detail", providerUuid] as const,
};
