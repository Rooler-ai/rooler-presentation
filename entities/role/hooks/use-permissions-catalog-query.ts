"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { PermissionRead } from "@/shared/api/generated/models";

import { roleEntityApi } from "../api/requests";
import { roleEntityKeys } from "../api/query-keys";

export interface PermissionGroup {
  /** Grouping key — the part before `:` (e.g. `load` for `load:read`). */
  resource: string;
  permissions: PermissionRead[];
}

/**
 * Closed permission catalog for the role builder, grouped by `resource`.
 * The catalog is static per deployment — cache it aggressively.
 */
export function usePermissionsCatalogQuery() {
  const scopeKey = useScopeKey();
  const query = useQuery({
    queryKey: roleEntityKeys.permissionCatalog(scopeKey),
    queryFn: () => roleEntityApi.permissionCatalog(),
    enabled: Boolean(scopeKey),
    staleTime: 30 * 60 * 1000,
  });

  const groups = useMemo<PermissionGroup[]>(() => {
    const byResource = new Map<string, PermissionRead[]>();
    for (const permission of query.data ?? []) {
      const bucket = byResource.get(permission.resource) ?? [];
      bucket.push(permission);
      byResource.set(permission.resource, bucket);
    }
    return [...byResource.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([resource, permissions]) => ({ resource, permissions }));
  }, [query.data]);

  return { ...query, groups };
}
