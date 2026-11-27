import type { ScopeKey } from "@/shared/tenancy";

/**
 * Factory for per-slice TanStack Query key factories, keyed on the page's
 * scope — `useScopeKey()` from `@/shared/tenancy`: `<orgUuid>|all` or
 * `<orgUuid>|a,b` (canonical: sorted, lower-cased ids). The organization is
 * part of the key because two organizations share the selection `all`; the
 * canonical form makes `b,a` and `a,b` one key. A selection change re-keys
 * every scoped query (the previous key's data stays until `gcTime`, so
 * flipping back is instant); an organization change clears the cache.
 *
 * Canonical shape (matches the hand-written factories it replaces):
 *   all(scopeKey)           → [...scope, scopeKey ?? "none"]
 *   lists(scopeKey)         → [...all, "list"]
 *   list(scopeKey, params)  → [...lists, params]
 *   detail(scopeKey, uuid)  → [...all, "detail", uuid]
 *   sub(scopeKey, ...p)     → [...all, ...p]   // ad-hoc slice sub-keys
 *
 * `"none"` is the off-tenant sentinel for a `useScopeKeyOptional()` reader
 * (`null` outside `/[org]`). The argument is the branded `ScopeKey`, which
 * only `scopeKey()` produces — a key is never a bare company uuid or a slug;
 * a test builds one with `scopeKey("org", ALL_COMPANIES)` or
 * `"o|all" as ScopeKey`.
 *
 * Slices keep their named export and can graft extra keys on top:
 *
 *   const base = createQueryKeys("accounting", "transactions");
 *   export const transactionKeys = {
 *     ...base,
 *     categories: (scopeKey: QueryScope) => base.sub(scopeKey, "categories"),
 *   };
 *
 * Always derive nested keys by spreading the parent (`lists` from `all`,
 * `list` from `lists`) — factories that inline arrays instead of spreading
 * silently break prefix invalidation when a segment drifts.
 *
 * Every member of every factory takes `scopeKey` first — `detail(uuid)`
 * included, since a row outside the selection is a 404 and must not be served
 * from another selection's cache. The only keys without a scope segment are
 * the selection-independent endpoints listed in
 * `widgets/tenant-shell/lib/selection-independent-keys.ts`;
 * `scoped-factories.test.ts` there fails on any other scope-less factory
 * member or inline `queryKey` literal. A zero-argument `root()` member is the
 * cross-scope prefix for invalidations only, never a query key.
 */

/** The scope argument of a key: a `ScopeKey`, or nothing for an off-tenant reader. */
export type QueryScope = ScopeKey | null | undefined;

export const createQueryKeys = (...scope: readonly string[]) => {
  const all = (scopeKey: QueryScope) => [...scope, scopeKey ?? "none"] as const;
  const lists = (scopeKey: QueryScope) => [...all(scopeKey), "list"] as const;

  return {
    all,
    lists,
    list: <TParams>(scopeKey: QueryScope, params: TParams) => [...lists(scopeKey), params] as const,
    detail: (scopeKey: QueryScope, uuid: string) => [...all(scopeKey), "detail", uuid] as const,
    sub: (scopeKey: QueryScope, ...parts: readonly unknown[]) =>
      [...all(scopeKey), ...parts] as const,
  };
};
