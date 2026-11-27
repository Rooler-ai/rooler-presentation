import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

/**
 * The scope of the `features/departments` factory (`departmentKeys`), spelled
 * here so an entity-level writer can invalidate the feature's reads across
 * every selection without importing the feature (ESLint boundaries forbid
 * feature → feature): a member's role change re-derives department
 * membership, so `features/members` refreshes `[...DEPARTMENTS_FEATURE_ROOT]`.
 */
export const DEPARTMENTS_FEATURE_ROOT = ["departments"] as const;

const base = createQueryKeys("department-entity");

/** Department entity query-key factory (scope-keyed). */
export const departmentEntityKeys = {
  ...base,
  options: (scopeKey: QueryScope) => base.sub(scopeKey, "options"),
};
