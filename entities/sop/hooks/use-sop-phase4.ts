"use client";

import { useQuery } from "@tanstack/react-query";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { sopPhase4Api } from "../api/phase4-requests";
import { sopKeys } from "../api/query-keys";

/** Today's values change only when a company saves its pay rules: a few minutes is fresh enough. */
const TOKENS_STALE_MS = 5 * 60_000;

/**
 * `GET /core/sop-tokens` (`department:read`) — the live values an SOP can
 * show, with today's value in each selected company. The editor's "Insert
 * live value" picker and its chips read it.
 */
export function useSopTokensQuery(enabled = true) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DEPARTMENT_READ);
  return useQuery({
    queryKey: sopKeys.tokens(scopeKey),
    queryFn: () => sopPhase4Api.tokens(),
    enabled: Boolean(scopeKey) && canRead && enabled,
    staleTime: TOKENS_STALE_MS,
  });
}

/** `GET /core/sops/{uuid}/duties` (`department:read`) — the SOP's recurring duties, in order. */
export function useSopDutiesQuery(sopUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DEPARTMENT_READ);
  return useQuery({
    queryKey: sopKeys.duties(scopeKey, sopUuid ?? ""),
    queryFn: () => sopPhase4Api.duties(sopUuid as string),
    enabled: Boolean(scopeKey) && Boolean(sopUuid) && canRead,
  });
}
