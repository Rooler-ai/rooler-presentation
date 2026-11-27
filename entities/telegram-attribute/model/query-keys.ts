import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * TanStack Query keys for the telegram-attribute entity. Lives here so the
 * store can invalidate without crossing into features/telegram. The list is
 * the selected companies' chat links, so it is scoped; `root` is the prefix
 * the organization-change sweep and cross-scope invalidations use.
 */
export const telegramAttributeKeys = {
  root: ["telegram", "attributes"] as const,
  all: (scopeKey: QueryScope) => [...telegramAttributeKeys.root, scopeKey ?? "none"] as const,
};
