import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("role-entity");

/** Role entity query-key factory (scope-keyed; roles are one set per organization). */
export const roleEntityKeys = {
  ...base,
  /** Single unparameterised list — emits the canonical `lists` shape. */
  list: (scopeKey: QueryScope) => base.lists(scopeKey),
  permissionCatalog: (scopeKey: QueryScope) => base.sub(scopeKey, "permission-catalog"),
};
