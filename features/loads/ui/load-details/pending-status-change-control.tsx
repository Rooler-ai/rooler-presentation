"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useEffect, useState } from "react";

import { getApiErrorMessage } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowNarrowRight, IconCheck, IconXClose } from "@/shared/ui/icons";

import { approveStatusRequest, rejectStatusRequest } from "../../api/loads";
import type { LoadPendingStatusChange } from "../../model/types";
import { capitalize } from "@/shared/lib/format";

const getStatusCode = (error: unknown): number | undefined =>
  (error as { response?: { status?: number } })?.response?.status;

/** `hold_for_load` → `Hold for load` — waypoint/trip status strings are snake_case. */
const formatStatus = (status: string): string => {
  const words = status.replace(/_/g, " ");
  return capitalize(words);
};

/**
 * Driver-initiated status-change request on the load (Figma 1660:119656) — the
 * "Pickup → Dropoff" pill with reject/approve squares in the Trip Details
 * header. Success is a no-op locally: the WS `load_status_change_resolved`
 * event invalidates the load queries and the refetched snapshot drops the
 * field. `409` (already resolved elsewhere) is swallowed for the same reason.
 * Dispatchers without `load:approve_status` see the transition read-only.
 */
export function PendingStatusChangeControl({ pending }: { pending: LoadPendingStatusChange }) {
  const canApprove = useCan(PERMISSIONS.LOAD_APPROVE_STATUS);
  const [action, setAction] = useState<null | "approve" | "reject">(null);

  // A decided request stays "busy" until the WS resolve refetches it away, but
  // a NEW request re-rendering this same mounted control must start fresh.
  const requestUuid = pending.request_uuid;
  useEffect(() => {
    setAction(null);
  }, [requestUuid]);

  const decide = async (decision: "approve" | "reject") => {
    if (action) return;
    setAction(decision);
    try {
      if (decision === "approve") await approveStatusRequest(requestUuid);
      else await rejectStatusRequest(requestUuid);
    } catch (error) {
      const status = getStatusCode(error);
      if (status === 409) return;
      setAction(null);
      showErrorToast(
        status === 403
          ? "You are not allowed to approve status changes"
          : getApiErrorMessage(error, "Could not resolve the status change request."),
      );
    }
  };

  const transition = (
    <span
      className="flex items-center gap-2 pl-3 text-sm/5 font-medium text-label"
      title={`Requested by ${pending.requested_by || "someone"} at ${new Date(`${pending.requested_at}Z`).toLocaleString()}`}
    >
      {formatStatus(pending.current_status)}
      <IconArrowNarrowRight className="size-4" />
      {formatStatus(pending.requested_status)}
    </span>
  );

  if (!canApprove) {
    return (
      <div className="flex h-9 items-center rounded-[10px] border border-line bg-surface pr-3">
        {transition}
      </div>
    );
  }

  /* Figma 1660:119656: the reject/approve squares are a joined 36px pair that
     forms the pill's right edge — each carries its own corners; `-m-px` lays
     them exactly over the container border. */
  return (
    <div className="flex h-9 items-center gap-3 rounded-[10px] border border-line bg-surface">
      {transition}
      <div className="-m-px flex items-center">
        <button
          type="button"
          aria-label="Reject status change"
          disabled={!!action}
          onClick={() => void decide("reject")}
          className="flex size-9 items-center justify-center rounded-l-[10px] border border-line bg-surface-card text-label hover:bg-surface-secondary disabled:opacity-50"
        >
          {action === "reject" ? <Spinner className="size-4" /> : <IconXClose className="size-4" />}
        </button>
        <button
          type="button"
          aria-label="Approve status change"
          disabled={!!action}
          onClick={() => void decide("approve")}
          className="-ml-px flex size-9 items-center justify-center rounded-r-[10px] bg-primary text-white hover:bg-primary/90 disabled:opacity-50"
        >
          {action === "approve" ? <Spinner className="size-4" /> : <IconCheck className="size-4" />}
        </button>
      </div>
    </div>
  );
}
