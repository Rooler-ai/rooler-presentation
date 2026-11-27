"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fetchAllPages } from "@/shared/api/pagination";

import { departmentsApi } from "../api/requests";
import { departmentKeys } from "../api/query-keys";
import type { DepartmentRead } from "../model/types";

/**
 * Every department in the company, drained across pages — the org chart's top
 * level. Distinct from `useDepartmentOptionsQuery`, which fetches one 100-row
 * page for a selector and would silently truncate a large org here.
 */
export function useAllDepartmentsQuery() {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: departmentKeys.allDepartments(scopeKey),
    queryFn: () => fetchAllPages<DepartmentRead>((pagination) => departmentsApi.list(pagination)),
    enabled: Boolean(scopeKey),
  });
}
