import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Dispatcher TanStack Query key factory — public contract.
 */
export const dispatcherKeys = {
  /** Every scope's dispatcher reads — a role / access change is visible under any `?company=`. */
  root: () => ["dispatcher"] as const,
  all: (scopeKey: QueryScope) => [...dispatcherKeys.root(), scopeKey ?? "none"] as const,
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...dispatcherKeys.all(scopeKey), "list", params] as const,
  /** Scoped like the list: a dispatcher outside the selection is a 404, not the cached row. */
  detail: (scopeKey: QueryScope, uuid: string) =>
    [...dispatcherKeys.all(scopeKey), "detail", uuid] as const,
  /**
   * The Activity tab's event log (BAC-517). Under `all`, so a member write's
   * root invalidation sweeps it; the rating / phone PATCH names it.
   */
  activity: (scopeKey: QueryScope, uuid: string) =>
    [...dispatcherKeys.all(scopeKey), "activity", uuid] as const,
};
