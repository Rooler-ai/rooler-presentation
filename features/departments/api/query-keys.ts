/** Departments TanStack Query key factory (scope-keyed). */
import { DEPARTMENTS_FEATURE_ROOT } from "@/entities/department";
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys(...DEPARTMENTS_FEATURE_ROOT);

/** Prefix for every member-directory query — use to invalidate them all. */
const memberDirectories = (scopeKey: QueryScope) => base.sub(scopeKey, "member-directory");

export const departmentKeys = {
  ...base,
  /**
   * Cross-scope prefix — invalidations only, never a query key. Membership is
   * derived from roles, so a role change made under one `?company=` selection
   * must refresh every selection's partition (features/members).
   */
  root: () => DEPARTMENTS_FEATURE_ROOT,
  options: (scopeKey: QueryScope) => base.sub(scopeKey, "options"),
  /** Whole department roster, drained across pages — powers the org chart. */
  allDepartments: (scopeKey: QueryScope) => base.sub(scopeKey, "all"),
  /** Whole member directory, drained across pages — powers the org chart. */
  allMembers: (scopeKey: QueryScope) => base.sub(scopeKey, "all-members"),
  members: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "members", uuid),
  memberDirectories,
  /** Flat company member directory (General → Department page). */
  memberDirectory: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...memberDirectories(scopeKey), params] as const,
  /** Member candidates for the Include/Exclude pickers, scoped by mode + roles. */
  memberCandidates: (scopeKey: QueryScope, mode: string, roleUuids: readonly string[]) =>
    base.sub(scopeKey, "member-candidates", mode, roleUuids),
  /**
   * Task routing per area (`GET /core/task-routes`). Org-level data, keyed
   * under the scope like every department read (ADR 0007).
   */
  taskRoutes: (scopeKey: QueryScope) => base.sub(scopeKey, "task-routes"),
};
