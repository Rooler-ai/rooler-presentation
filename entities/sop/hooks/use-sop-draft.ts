"use client";

import { useQuery } from "@tanstack/react-query";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { sopDraftApi } from "../api/draft-requests";
import { sopKeys } from "../api/query-keys";

/**
 * `GET /core/sops/{uuid}/draft?language=` — the draft as stored, with
 * `locked_by` / `locked_until`. The editor reads it for the read-only view
 * while someone else holds the lock; an editor that holds the lock works from
 * the lock's own answer instead. Never refetched behind the user's back: the
 * view says when it was read and offers "Try again".
 */
export function useSopDraftQuery(
  sopUuid: string | null | undefined,
  language: string | null | undefined,
  enabled = true,
) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DEPARTMENT_READ);
  return useQuery({
    queryKey: sopKeys.draft(scopeKey, sopUuid ?? "", language ?? ""),
    queryFn: () => sopDraftApi.get(sopUuid as string, language as string),
    enabled: Boolean(scopeKey) && Boolean(sopUuid) && Boolean(language) && canRead && enabled,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
}
