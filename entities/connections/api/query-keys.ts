import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

/**
 * Scope + shape deliberately match `features/integrations/api/query-keys.ts`'s
 * `integrationsKeys.connections` — same endpoint, so both hooks land on one
 * TanStack cache entry instead of fetching (and invalidating) independently.
 * `features/` can't be imported from here, so the key is duplicated rather
 * than shared; keep the two in sync if either scope string changes.
 */
const base = createQueryKeys("integrations");

export const connectionKeys = {
  ...base,
  list: (scopeKey: QueryScope) => base.sub(scopeKey, "connections"),
};
