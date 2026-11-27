import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * TanStack Query key factory for the email feature.
 * Import from here to invalidate cache without pulling UI. A grant is an
 * integrations connection of the selected companies, so every read under it
 * is scoped; `root` is the prefix the organization-change sweep uses.
 */
export const emailKeys = {
  root: ["email"] as const,
  all: (scopeKey: QueryScope) => ["email", scopeKey ?? "none"] as const,
  // Grants are keyed by `entities/email` (`emailGrantKeys`) — the list is
  // cross-feature, and a second key over it is what let two differently
  // shaped queries share one cache entry.
  folders: (scopeKey: QueryScope, grantUuid: string) =>
    [...emailKeys.all(scopeKey), "folders", grantUuid] as const,
  /** Prefix over every cached thread list of a grant — what realtime invalidates. */
  threadListsByGrant: (scopeKey: QueryScope, grantUuid: string) =>
    [...emailKeys.all(scopeKey), "threads", grantUuid] as const,
  threadsList: (scopeKey: QueryScope, grantUuid: string, search: string, filtersKey: string) =>
    [...emailKeys.threadListsByGrant(scopeKey, grantUuid), search, filtersKey] as const,
  threadMessagesByGrant: (scopeKey: QueryScope, grantUuid: string) =>
    [...emailKeys.all(scopeKey), "messages", grantUuid] as const,
  threadMessages: (
    scopeKey: QueryScope,
    grantUuid: string | undefined,
    threadId: string | undefined,
  ) => [...emailKeys.all(scopeKey), "messages", grantUuid ?? "none", threadId ?? "none"] as const,
};
