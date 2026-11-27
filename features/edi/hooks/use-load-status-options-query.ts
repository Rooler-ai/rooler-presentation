"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { ediLoadApi } from "../api/load";
import { ediLoadKeys } from "../api/query-keys";

/**
 * Which 214s this load can send, and which already went. `edi_enabled: false`
 * means the load didn't come from a tender — there is no counterparty
 * expecting status messages.
 */
export function useLoadStatusOptionsQuery(loadUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: ediLoadKeys.statusOptions(scopeKey, loadUuid ?? ""),
    queryFn: () => ediLoadApi.getLoadStatusOptions(loadUuid as string),
    enabled: Boolean(scopeKey && loadUuid),
  });
}
