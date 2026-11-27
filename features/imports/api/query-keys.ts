import type { QueryScope } from "@/shared/api/create-query-keys";

/** Import-wizard TanStack Query key factory. */
export const importsKeys = {
  /**
   * Expected-columns schema of one import kind (`GET /imports/{kind}/schema`)
   * — static per kind, so no scope (`selection-independent-keys.ts`).
   */
  schema: (kind: string) => ["imports", "schema", kind] as const,
  /** Every scoped import read — runs and rules span the selection. */
  all: (scopeKey: QueryScope) => ["imports", scopeKey ?? "none"] as const,
  /** Import-run reads (`GET /imports`) — staged email runs key nests under it. */
  runs: (scopeKey: QueryScope) => [...importsKeys.all(scopeKey), "runs"] as const,
  /** Email watch rules (`GET /imports/email-rules`). */
  emailRules: (scopeKey: QueryScope) => [...importsKeys.all(scopeKey), "email-rules"] as const,
};
