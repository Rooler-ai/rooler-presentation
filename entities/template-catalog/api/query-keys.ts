import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Template catalog TanStack Query key factory.
 */
export const templateCatalogKeys = {
  all: (scopeKey: QueryScope) => ["template-catalog", scopeKey ?? "none"] as const,
  lists: (scopeKey: QueryScope) => [...templateCatalogKeys.all(scopeKey), "list"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...templateCatalogKeys.lists(scopeKey), params] as const,
  /** Scoped like the list: a template outside the selection is a 404, not the cached row. */
  detail: (scopeKey: QueryScope, templateUuid: string) =>
    [...templateCatalogKeys.all(scopeKey), "detail", templateUuid] as const,
};
