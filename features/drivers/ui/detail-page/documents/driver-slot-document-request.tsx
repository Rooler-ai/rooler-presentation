"use client";

/**
 * What a driver's CDL / medical card slot gains on the Documents tab (backend
 * issue #192, §3), inside the slot's modal: "Request from driver" — the Rooler
 * Telegram bot asks the driver, and the file they send becomes the slot's
 * current version — and the request still open for this document, with when the
 * driver was last reminded and a Cancel. `driverSlotExtras` is what the page
 * hands the tab.
 *
 * Not mounted for now: the driver page leaves `renderSlotExtras` out until the
 * backend settles where the bot delivers the ask (handoffs/BAC-530).
 */
import { useState, type ReactNode } from "react";

import type { DriverDocumentRequestRead } from "@/shared/api/generated/models";
import { formatDateTime } from "@/shared/lib/format";
import { Can, PERMISSIONS } from "@/shared/rbac";
import type { DriverDocumentKind } from "@/shared/schemas";
import { ConfirmDialog, showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";

import { useDriverDetailQuery } from "../../../hooks/use-driver-detail-query";
import {
  useCancelDriverDocumentRequestMutation,
  useOpenDriverDocumentRequestsQuery,
} from "../../../hooks/use-driver-document-requests";
import { documentKindOfSlot } from "../../../lib/document-slot-kind";
import { RequestDriverDocumentDialog } from "./request-driver-document-dialog";

const TEXT_BUTTON =
  "rounded-md px-1 text-sm/5 font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40";

function RequestButton({ driverUuid, kind }: { driverUuid: string; kind: DriverDocumentKind }) {
  const [open, setOpen] = useState(false);
  // In cache already — the page shell around the tab reads it.
  const { data: driver } = useDriverDetailQuery(driverUuid);
  return (
    <Can permission={PERMISSIONS.DRIVER_UPDATE}>
      <Button
        type="button"
        variant="outline"
        className="h-8 self-start px-3"
        onClick={() => setOpen(true)}
      >
        Request from driver
      </Button>
      {driver ? (
        <RequestDriverDocumentDialog
          driver={driver}
          open={open}
          onOpenChange={setOpen}
          kind={kind}
        />
      ) : null}
    </Can>
  );
}

function OpenRequestRow({
  driverUuid,
  request,
}: {
  driverUuid: string;
  request: DriverDocumentRequestRead;
}) {
  const cancelMutation = useCancelDriverDocumentRequestMutation(driverUuid);
  const [confirming, setConfirming] = useState(false);
  const remindedAt = request.last_notified_at ?? request.created_at;
  return (
    <div className="flex items-start justify-between gap-3 px-3 py-2 text-sm/5">
      <span className="min-w-0 text-label-secondary">
        <span className="font-medium text-label">Requested from the driver</span>
        {request.requested_by?.full_name ? ` by ${request.requested_by.full_name}` : ""}
        {/* A driver can work for several companies of the organization over time;
            the request belongs to the one that asked. */}
        {request.company?.name ? ` for ${request.company.name}` : ""} · Reminded{" "}
        {formatDateTime(remindedAt)}
        {request.note ? ` · “${request.note}”` : ""}
      </span>
      <Can permission={PERMISSIONS.DRIVER_UPDATE}>
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className={`${TEXT_BUTTON} shrink-0 text-label-secondary hover:text-label`}
        >
          Cancel
        </button>
      </Can>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Cancel this request?"
        description={`${request.doc_label} will no longer be asked of the driver.`}
        confirmLabel="Cancel request"
        pendingLabel="Cancelling…"
        isPending={cancelMutation.isPending}
        onConfirm={() =>
          cancelMutation.mutate(request.uuid, {
            onSuccess: () => setConfirming(false),
            onError: (error) => showApiErrorToast(error, "Could not cancel the request"),
          })
        }
      />
    </div>
  );
}

/** The open requests for one document kind, one row each (normally none or one). */
function OpenRequests({ driverUuid, kind }: { driverUuid: string; kind: DriverDocumentKind }) {
  const { data } = useOpenDriverDocumentRequestsQuery(driverUuid);
  const requests = (data?.items ?? []).filter((request) => request.doc_kind === kind);
  if (requests.length === 0) return null;
  return (
    <div className="divide-y divide-line rounded-2xl border border-line">
      {requests.map((request) => (
        <OpenRequestRow key={request.uuid} driverUuid={driverUuid} request={request} />
      ))}
    </div>
  );
}

/**
 * For `DocumentsTab`'s `renderSlotExtras` (a feature does not depend on a widget,
 * the page joins the two): the CDL and medical card slots get the ask, every
 * other slot nothing.
 */
export function driverSlotExtras(driverUuid: string) {
  return function renderDriverSlotExtras(slot: { code: string }): ReactNode {
    const kind = documentKindOfSlot(slot.code);
    if (!kind) return null;
    return (
      <div className="flex flex-col gap-2">
        <OpenRequests driverUuid={driverUuid} kind={kind} />
        <RequestButton driverUuid={driverUuid} kind={kind} />
      </div>
    );
  };
}
