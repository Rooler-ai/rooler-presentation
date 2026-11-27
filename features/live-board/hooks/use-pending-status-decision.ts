"use client";

import * as React from "react";

import { showErrorToast } from "@/shared/ui/toast-helpers";
import { getErrorMessage } from "@/shared/lib/errors";

import { liveBoardApi } from "../api/live-board";
import type { PendingStatusChange } from "../model/dispatch";

const getStatusCode = (error: unknown): number | undefined =>
  (error as { response?: { status?: number } })?.response?.status;

/**
 * Approve/reject a pending driver-initiated status change. Shared by the
 * Status cell's badge (spreadsheet mode) and the row overlay (grid mode) so
 * both stay in sync on one decision. Success is a no-op — the WS
 * `load_status_change_resolved` event clears `pending` on every session. A
 * `409` (already resolved elsewhere) is swallowed for the same reason.
 */
export function usePendingStatusDecision(pending: PendingStatusChange | null) {
  const [action, setAction] = React.useState<null | "approve" | "reject">(null);

  // The row (and this hook instance) is reused across requests — reset the
  // busy state when a *new* request lands on the same row, otherwise a stale
  // "approve" from the last request would keep the button spinning forever.
  const requestUuid = pending?.requestUuid ?? null;
  React.useEffect(() => {
    setAction(null);
  }, [requestUuid]);

  const decide = async (decision: "approve" | "reject") => {
    if (!pending || action) return;
    setAction(decision);
    try {
      if (decision === "approve") {
        await liveBoardApi.approveStatusRequest(pending.requestUuid);
      } else {
        await liveBoardApi.rejectStatusRequest(pending.requestUuid);
      }
    } catch (error) {
      const status = getStatusCode(error);
      if (status === 409) return;
      setAction(null);
      showErrorToast(
        status === 403 ? "You are not allowed to approve status changes" : getErrorMessage(error),
      );
    }
  };

  return { action, decide };
}
