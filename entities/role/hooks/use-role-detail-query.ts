"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { roleEntityApi } from "../api/requests";
import { roleEntityKeys } from "../api/query-keys";

/**
 * Single role with its full permission list (RoleDetail).
 *
 * `enabled: false` keeps the cached detail readable while marking the query
 * inactive, so a list-wide invalidation skips it — the editor turns it off
 * while deleting the role, when a refetch could only 404.
 */
export function useRoleDetailQuery(
  roleUuid: string | null | undefined,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: roleEntityKeys.detail(scopeKey, roleUuid ?? "none"),
    queryFn: () => roleEntityApi.detail(roleUuid as string),
    enabled: enabled && Boolean(scopeKey) && Boolean(roleUuid),
    // A deleted/foreign uuid is a stable 404: the client-wide `retryNon4xx`
    // default surfaces it at once (a per-hook predicate that read
    // `statusCode` off the AxiosError never matched and retried it twice).
  });
}
