"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetPtiApi } from "../api/requests";
import { fleetPtiKeys } from "../api/query-keys";

export interface PtiTemplatesQueryParams {
  isActive?: boolean;
}

export function usePtiTemplatesQuery(params: PtiTemplatesQueryParams = {}) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetPtiKeys.list(scopeKey, params),
    queryFn: () => fleetPtiApi.list({ is_active: params.isActive ?? undefined }),
    enabled: Boolean(scopeKey),
  });
}
