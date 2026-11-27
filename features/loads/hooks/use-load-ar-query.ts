"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { getLoadAr } from "../api/loads";
import { loadsKeys } from "../api/query-keys";

/**
 * Where the load stands with AR (`GET /loads/{uuid}/ar`) — invoice status,
 * invoice number, factoring name and the batch uuid that opens the AR drawer.
 * All fields are null until the load is put on an AR batch.
 */
export const useLoadArQuery = (loadUuid: string | null | undefined) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.ar(scopeKey, loadUuid ?? ""),
    queryFn: () => getLoadAr(loadUuid as string),
    enabled: Boolean(scopeKey && loadUuid),
  });
};
