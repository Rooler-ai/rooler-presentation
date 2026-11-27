"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { ArchiveReason, ResurfaceSnoozeMonths } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { hrCandidatesApi } from "../api/requests";
import { hrCandidatesKeys } from "../api/query-keys";

/**
 * When a person archived with `reason` comes back as "Eligible again"
 * (`GET /hr/candidates/{uuid}/archive-preview`) — the archive dialog's line
 * under the reason picker. Only while the dialog is open with a reason picked,
 * and with `candidate:update` (what the route checks). The previous reason's
 * answer stays up while the next one loads, so the block doesn't flicker.
 */
export function useArchivePreviewQuery(
  candidateUuid: string,
  reason: string,
  { enabled }: { enabled: boolean },
) {
  const scopeKey = useScopeKey();
  const canUpdate = useCan(PERMISSIONS.CANDIDATE_UPDATE);
  return useQuery({
    queryKey: hrCandidatesKeys.archivePreview(scopeKey, candidateUuid, reason),
    queryFn: () => hrCandidatesApi.archivePreview(candidateUuid, reason as ArchiveReason),
    enabled: Boolean(scopeKey) && enabled && Boolean(reason) && canUpdate,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

/**
 * An Eligible again card's Snooze (3, 6 or 12 months) and Don't resurface
 * (`POST /hr/candidates/{uuid}/resurface/snooze` · `/off`, `candidate:update`).
 * They answer the candidate; the board, the lists and the case refetch (the
 * card leaves the group). The caller toasts — a 409 says why it was refused.
 */
export function useSnoozeResurfaceMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["hr-candidates", "resurface", "snooze"],
    mutationFn: ({ uuid, months }: { uuid: string; months: ResurfaceSnoozeMonths }) =>
      hrCandidatesApi.snoozeResurface(uuid, months),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: hrCandidatesKeys.all(scopeKey) }),
  });
}

export function useStopResurfaceMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["hr-candidates", "resurface", "off"],
    mutationFn: (uuid: string) => hrCandidatesApi.stopResurface(uuid),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: hrCandidatesKeys.all(scopeKey) }),
  });
}
