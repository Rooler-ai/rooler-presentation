"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrCandidatesApi } from "../api/requests";
import { hrCandidatesKeys } from "../api/query-keys";

/** Single candidate detail (`GET /hr/candidates/{uuid}`). */
export function useCandidateDetailQuery(uuid: string | undefined) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: hrCandidatesKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => hrCandidatesApi.get(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}
