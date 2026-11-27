/**
 * TanStack Query key factory for the integrations feature.
 *
 * Connections are scoped by the caller identity (company scope + user), so we
 * key the connection list by the scope key. Providers are a global catalog but filtered
 * by (scope, category), so we key by those.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("integrations");

export const integrationsKeys = {
  ...base,

  providers: (
    scopeKey: QueryScope,
    filters: { scope?: string | null; category?: string | null } = {},
  ) => base.sub(scopeKey, "providers", filters.scope ?? "any", filters.category ?? "any"),

  /** Every provider detail — a connection change touches the `connections` each one carries. */
  providerDetails: (scopeKey: QueryScope) => base.sub(scopeKey, "provider"),

  providerDetail: (scopeKey: QueryScope, key: string) => base.sub(scopeKey, "provider", key),

  connections: (scopeKey: QueryScope) => base.sub(scopeKey, "connections"),

  connection: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "connections", uuid),

  /**
   * One list behind a setting's `options_path` (a QuickBooks chart of accounts).
   * Deliberately NOT under `connections`: saving the form invalidates those, and
   * the lists are live provider calls kept for the life of the form.
   */
  settingOptions: (scopeKey: QueryScope, connectionUuid: string, path: string) =>
    base.sub(scopeKey, "setting-options", connectionUuid, path),
};
