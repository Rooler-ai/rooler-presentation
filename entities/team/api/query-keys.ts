import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const SCOPE = "team-entity";
const base = createQueryKeys(SCOPE);

/**
 * Team entity query-key factory (company-scoped). The single source of truth
 * for team reads shared across features — a team mutation invalidates
 * `teamEntityKeys.all(scopeKey)` so every avatar group re-reads its roster.
 */
export const teamEntityKeys = {
  ...base,
  /** Cross-scope prefix — invalidations only (a member's role / access change re-draws every roster). */
  root: () => [SCOPE] as const,
  /** Team uuid → members, derived from one drained member-directory read. */
  membersIndex: (scopeKey: QueryScope) => base.sub(scopeKey, "members-index"),
  /** Flat list of active teams (uuid, name, department) for chips and pickers. */
  options: (scopeKey: QueryScope) => base.sub(scopeKey, "options"),
};
