"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  hrHiringCdlVerificationOverrideCdlVerification,
  hrHiringCdlVerificationRerunCdlVerification,
  hrHiringCdlVerificationUndoCdlOverride,
} from "@/shared/api/generated/hr-hiring-cdl-verification/hr-hiring-cdl-verification";
import {
  hrHiringDocumentsCancelDocumentRequest,
  hrHiringDocumentsSendDocumentRequests,
} from "@/shared/api/generated/hr-hiring-documents/hr-hiring-documents";
import type { CdlVerificationRead } from "@/shared/api/generated/models";

import { hrCandidatesKeys } from "../api/query-keys";
import { cdlVerificationKey, restartCdlCheckingWait } from "./use-candidate-cdl-verification-query";

/** Both sides, every time — a side already asked for is reminded, not asked twice. */
const CDL_PHOTO_KINDS = ["cdl_front", "cdl_back"];

/**
 * The CDL verification step's commands (docs/guides/hr/05-cdl-verification.md).
 * An answer that carries the board goes straight into its cache; every
 * command then refetches the hiring case, whose step status moved with it.
 * The caller decides what the user sees (`showApiErrorToast` on an error).
 */
export function useCandidateCdlVerificationActions(candidateUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const boardKey = cdlVerificationKey(scopeKey, candidateUuid);

  const refreshCase = () =>
    queryClient.invalidateQueries({
      queryKey: hrCandidatesKeys.hiringCase(scopeKey, candidateUuid),
    });
  const refreshBoard = () => queryClient.invalidateQueries({ queryKey: boardKey });
  const putBoard = (board: CdlVerificationRead) => {
    queryClient.setQueryData(boardKey, board);
    return refreshCase();
  };

  /**
   * "Re-run check" (202 either way). With every photo already read the match
   * runs during the request and the board comes back; otherwise the photos
   * are read again in the background and the board polls until it lands.
   */
  const rerun = useMutation({
    mutationFn: () => hrHiringCdlVerificationRerunCdlVerification(candidateUuid),
    onSuccess: (result) => {
      if (!result.queued && result.verification) return putBoard(result.verification);
      restartCdlCheckingWait(candidateUuid);
      return Promise.all([refreshBoard(), refreshCase()]);
    },
  });

  /** "Request front and back photos" — one upload link by text / email. */
  const requestPhotos = useMutation({
    mutationFn: () =>
      hrHiringDocumentsSendDocumentRequests(candidateUuid, { doc_kinds: CDL_PHOTO_KINDS }),
    onSuccess: () => Promise.all([refreshBoard(), refreshCase()]),
  });

  /** "Cancel request" — the step goes back to its last match result. */
  const cancelRequest = useMutation({
    mutationFn: (requestUuid: string) => hrHiringDocumentsCancelDocumentRequest(requestUuid),
    onSuccess: () => Promise.all([refreshBoard(), refreshCase()]),
  });

  /** "Override and mark complete" — a reason of 10–2000 characters, kept on the record. */
  const override = useMutation({
    mutationFn: (reason: string) =>
      hrHiringCdlVerificationOverrideCdlVerification(candidateUuid, { reason }),
    onSuccess: putBoard,
  });

  /** "Undo" the override — back to needs review. */
  const undoOverride = useMutation({
    mutationFn: () => hrHiringCdlVerificationUndoCdlOverride(candidateUuid),
    onSuccess: putBoard,
  });

  return { rerun, requestPhotos, cancelRequest, override, undoOverride };
}
