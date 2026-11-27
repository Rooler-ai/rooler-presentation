"use client";

import { useCompanyRolesQuery } from "@/entities/role";

/**
 * Company roles for the department Roles picker — backed by `GET /auth/rbac/roles`
 * via `entities/role` (the legacy `/core/roles` endpoint was removed server-side).
 * Roles change rarely; the entity hook caches and shares the list.
 */
export function useRolesQuery() {
  const query = useCompanyRolesQuery();
  return { ...query, data: query.all };
}
