"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { departmentEntityApi } from "../api/requests";
import { departmentEntityKeys } from "../api/query-keys";

export interface DepartmentOption {
  uuid: string;
  name: string;
}

const OPTIONS_LIMIT = 100;

/**
 * Flat list of department options (uuid + name) for selectors. Active first,
 * fetched in a single page (org structures are small).
 */
export function useDepartmentOptionsQuery() {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: departmentEntityKeys.options(scopeKey),
    queryFn: () => departmentEntityApi.list({ page: 1, limit: OPTIONS_LIMIT }),
    enabled: Boolean(scopeKey),
  });

  const options: DepartmentOption[] = useMemo(
    () =>
      (query.data?.items ?? [])
        .filter((d) => d.is_active)
        .map((d) => ({ uuid: d.uuid, name: d.name })),
    [query.data?.items],
  );

  return { ...query, options };
}
