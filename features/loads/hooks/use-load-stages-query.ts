"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { getLoadStages } from "../api/loads";
import { loadsKeys } from "../api/query-keys";

/**
 * The load's end-to-end pipeline (`GET /loads/{uuid}/stages`) for the header
 * stepper. Status mutations invalidate `loadsKeys.all`, which covers this key,
 * so the ladder refreshes after every transition.
 */
export const useLoadStagesQuery = (loadUuid: string | null | undefined) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.stages(scopeKey, loadUuid ?? ""),
    queryFn: () => getLoadStages(loadUuid as string),
    enabled: Boolean(scopeKey && loadUuid),
  });
};
