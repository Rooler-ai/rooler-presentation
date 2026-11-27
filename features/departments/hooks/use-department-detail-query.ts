"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { departmentsApi } from "../api/requests";
import { departmentKeys } from "../api/query-keys";

/** Single department with members — `GET /api/v1/core/departments/{uuid}`. */
export function useDepartmentDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: departmentKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => departmentsApi.get(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}
