"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { departmentsApi } from "../api/requests";
import { departmentKeys } from "../api/query-keys";

/**
 * Department members — `GET /api/v1/core/departments/{uuid}/members`. Fetched
 * independently of the department detail so the drawer opens immediately and the
 * Members table carries its own loading state.
 */
export function useDepartmentMembersQuery(uuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: departmentKeys.members(scopeKey, uuid ?? ""),
    queryFn: () => departmentsApi.members(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}
