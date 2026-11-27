/**
 * Custom agents TanStack Query key factory — public contract of the feature.
 * External code may import only this module to invalidate cache without
 * pulling UI or hooks.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("ai-agents");

export const aiAgentsKeys = {
  all: base.all,
  lists: base.lists,
  list: base.list,
  detail: base.detail,
  options: (scopeKey: QueryScope) => base.sub(scopeKey, "options"),
  templates: (scopeKey: QueryScope, kind?: string, category?: string) =>
    base.sub(scopeKey, "templates", kind ?? "all", category ?? "all"),
  memories: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "memories", uuid),
};
