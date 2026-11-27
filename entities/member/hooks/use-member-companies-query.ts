"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { memberEntityApi } from "../api/requests";
import { memberEntityKeys } from "../api/query-keys";

/**
 * A member's company access (`GET /core/members/{uuid}/companies`) — the
 * companies they can reach among the viewer's own. `null` parks the read.
 */
export function useMemberCompaniesQuery(userUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: memberEntityKeys.companies(scopeKey, userUuid ?? ""),
    queryFn: () => memberEntityApi.companies(userUuid as string),
    enabled: Boolean(scopeKey) && Boolean(userUuid),
  });
}
