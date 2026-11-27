import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("claims");

export const claimsKeys = {
  ...base,
  /** Keeps the historical `{}` params default so no-arg callers hit the same cache entry. */
  list: (scopeKey: QueryScope, params: Record<string, unknown> = {}) => base.list(scopeKey, params),
  /** The company's own task-status catalog — one unpaginated list per company. */
  taskStatuses: (scopeKey: QueryScope) => base.sub(scopeKey, "task-statuses"),
  /** Checklist tasks of one claim (`GET /claims/{uuid}/tasks`). */
  tasks: (scopeKey: QueryScope, uuid: string) => [...base.detail(scopeKey, uuid), "tasks"] as const,
};
