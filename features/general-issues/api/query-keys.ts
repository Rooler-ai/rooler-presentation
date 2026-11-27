import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("general-issues");

export const generalIssuesKeys = {
  ...base,
  list: (scopeKey: QueryScope, params: Record<string, unknown> = {}) => base.list(scopeKey, params),
  tasks: (scopeKey: QueryScope, uuid: string) => [...base.detail(scopeKey, uuid), "tasks"] as const,
};
