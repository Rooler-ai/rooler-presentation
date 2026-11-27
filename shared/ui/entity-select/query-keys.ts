import type { QueryScope } from "@/shared/api/create-query-keys";

import type { EntityType } from "./entity-sources";

/**
 * Keys of the shared entity pickers (`EntitySelect`, the create-load broker
 * panel) — scoped: a search answers for the selected companies, so one
 * selection's rows must not serve another's. Every picker of one type shares
 * the `byType` prefix, which a create/update mutation invalidates.
 */
export const entitySelectKeys = {
  all: (scopeKey: QueryScope) => ["entity-select", scopeKey ?? "none"] as const,
  byType: (scopeKey: QueryScope, entityType: EntityType) =>
    [...entitySelectKeys.all(scopeKey), entityType] as const,
  /** The single picker's paged search; `paramsKey` is the serialized extra filters. */
  list: (scopeKey: QueryScope, entityType: EntityType, search: string, paramsKey: string) =>
    [...entitySelectKeys.byType(scopeKey, entityType), "list", search, paramsKey] as const,
  /** The multi picker's paged search — its own entry, the rows map differently. */
  multi: (scopeKey: QueryScope, entityType: EntityType, search: string, paramsKey: string) =>
    [...entitySelectKeys.byType(scopeKey, entityType), "multi", search, paramsKey] as const,
  /** One uuid's label, for a value that is not in the loaded page. */
  resolve: (scopeKey: QueryScope, entityType: EntityType, uuid: string) =>
    [...entitySelectKeys.byType(scopeKey, entityType), "resolve", uuid] as const,
  /** Several uuids' labels in one request (`uuids` comma-joined). */
  resolveMany: (scopeKey: QueryScope, entityType: EntityType, uuids: string) =>
    [...entitySelectKeys.byType(scopeKey, entityType), "resolve-many", uuids] as const,
};
