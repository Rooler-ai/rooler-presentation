"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import type { RoleListItem } from "@/shared/api/generated/models";

import { roleEntityApi } from "../api/requests";
import { roleEntityKeys } from "../api/query-keys";

export interface RoleView extends RoleListItem {
  isCustom: boolean;
}

function toView(role: RoleListItem): RoleView {
  return { ...role, isCustom: !role.is_system };
}

/**
 * All assignable ORGANIZATION roles (`GET /auth/rbac/roles` — org-owned,
 * selection-independent; a member holds one role for every company), split
 * into `system` (shared, read-only defaults) and `custom` (the organization's
 * own, fully editable) buckets. The name predates the restructure; the key is
 * the scope key like every other read.
 */
export function useCompanyRolesQuery() {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: roleEntityKeys.list(scopeKey),
    queryFn: () => roleEntityApi.list(),
    enabled: Boolean(scopeKey),
    staleTime: 5 * 60 * 1000,
  });

  const buckets = useMemo(() => {
    const list = (query.data ?? []).map(toView);
    return {
      all: list,
      system: list.filter((r) => !r.isCustom),
      custom: list.filter((r) => r.isCustom),
    };
  }, [query.data]);

  return { ...query, ...buckets };
}
