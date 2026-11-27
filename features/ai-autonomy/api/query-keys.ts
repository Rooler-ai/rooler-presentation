/**
 * Autonomous agents TanStack Query key factory — public contract of the feature.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("ai-autonomy");

export const aiAutonomyKeys = {
  all: base.all,
  triggers: (scopeKey: QueryScope, params: object = {}) => base.sub(scopeKey, "triggers", params),
  triggerLists: (scopeKey: QueryScope) => base.sub(scopeKey, "triggers"),
  trigger: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "trigger", uuid),
  triggerRuns: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "trigger-runs", uuid),
  inbox: (scopeKey: QueryScope, params: object = {}) => base.sub(scopeKey, "inbox", params),
  inboxLists: (scopeKey: QueryScope) => base.sub(scopeKey, "inbox"),
  inboxCounts: (scopeKey: QueryScope) => base.sub(scopeKey, "inbox-counts"),
};
