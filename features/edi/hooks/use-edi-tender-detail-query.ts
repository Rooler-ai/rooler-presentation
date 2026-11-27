"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { ediTendersApi } from "../api/tenders";
import { ediTendersKeys } from "../api/query-keys";

/**
 * One tender with its preview — waypoints, references, weight, payment method,
 * and the load once it has been accepted.
 */
export function useEdiTenderDetailQuery(tenderUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: ediTendersKeys.detail(scopeKey, tenderUuid ?? ""),
    queryFn: () => ediTendersApi.getEdiTender(tenderUuid as string),
    enabled: Boolean(scopeKey && tenderUuid),
  });
}
