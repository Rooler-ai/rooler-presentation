"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { ediSetupRequestsApi } from "../api/setup-requests";
import { ediSetupRequestsKeys } from "../api/query-keys";

export function useEdiSetupRequestDetailQuery(requestUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: ediSetupRequestsKeys.detail(scopeKey, requestUuid ?? ""),
    queryFn: () => ediSetupRequestsApi.getEdiSetupRequest(requestUuid as string),
    enabled: Boolean(scopeKey && requestUuid),
  });
}
