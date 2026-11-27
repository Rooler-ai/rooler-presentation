"use client";

import { memo, useState } from "react";

import { AssigneeSelect } from "@/entities/member";

import type { EdiSetupRequestDetailRead } from "@/shared/api/generated/models";
import { getErrorMessage } from "@/shared/lib/errors";
import { formatDate } from "@/shared/lib/format";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";

import {
  useCancelEdiSetupRequestMutation,
  useUpdateEdiSetupRequestMutation,
} from "../../hooks/use-edi-setup-request-mutations";
import { isOpenSetupRequestStatus } from "../../model/status-labels";
import { EdiSetupInfoPanel } from "../status/edi-setup-info-panel";
import { EdiDetailModal, EdiFactCard } from "../shared";
import { SetupRequestStatusBadge } from "./setup-request-status-badge";
import { SetupRequestStatusDialog } from "./setup-request-status-dialog";

export interface SetupRequestDetailModalProps {
  data: EdiSetupRequestDetailRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The agreement as filed (Figma 3446:43922): what was asked for, who is on
 * each end, and the terms it was accepted under — the same panel the setup
 * form showed, now read back.
 *
 * The design draws only the facts. The onboarding actions stay: a request that
 * cannot be withdrawn or moved along from the one place it is read is a dead
 * end, and there is nowhere else in the product to do either.
 */
export function SetupRequestDetailModal({
  data,
  open,
  onOpenChange,
}: SetupRequestDetailModalProps) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const cancelMutation = useCancelEdiSetupRequestMutation();
  const updateMutation = useUpdateEdiSetupRequestMutation();
  const canCreate = useCan(PERMISSIONS.EDI_SETUP_REQUEST_CREATE);
  const canWithdraw = canCreate && isOpenSetupRequestStatus(data.status);
  // `PATCH /edi/setup-requests/{uuid}` documents itself as "amend an OPEN
  // request", so the same predicate that gates Withdraw gates this: on a
  // rejected or cancelled request the picker would offer a write the backend
  // refuses, and its declared responses are only 200/422 — a generic error
  // toast with nothing to tell the operator.
  const canUpdateStatus = useCan(PERMISSIONS.EDI_SETUP_REQUEST_UPDATE);
  const canReassign = canUpdateStatus && isOpenSetupRequestStatus(data.status);
  /** Export used to hold this bar up on its own; without it, it can be empty. */
  const hasFooterActions = canWithdraw || canUpdateStatus;

  /**
   * Reassignment writes straight from the fact cell rather than through an edit
   * dialog: it is the one field on a filed request that legitimately changes
   * afterwards — the weeks of guideline calls outlive whoever first picked it
   * up — and `EdiSetupRequestUpdate.assignee_uuid` exists precisely so it can
   * (BAC-379). `null` clears the owner, which the backend accepts.
   */
  const handleReassign = (uuid: string | null) => {
    if ((data.assignee?.uuid ?? null) === uuid) return;
    updateMutation.mutate(
      { uuid: data.uuid, data: { assignee_uuid: uuid } },
      {
        onSuccess: () => showSuccessToast(uuid ? "Assignee updated" : "Assignee cleared"),
        onError: (error) => showErrorToast(getErrorMessage(error)),
      },
    );
  };

  return (
    <>
      <EdiDetailModal
        open={open}
        onOpenChange={onOpenChange}
        title="EDI Partner Agreement"
        titleAdornment={<SetupRequestStatusBadge status={data.status} />}
        footer={
          hasFooterActions ? (
            <>
              {canWithdraw ? (
                <Button
                  variant="outline"
                  onClick={() => setCancelOpen(true)}
                  className="h-9 cursor-pointer rounded-xl border-line text-destructive shadow-none hover:bg-destructive/10 hover:text-destructive"
                >
                  Withdraw request
                </Button>
              ) : null}
              <Can permission={PERMISSIONS.EDI_SETUP_REQUEST_UPDATE}>
                <Button
                  variant="outline"
                  onClick={() => setStatusOpen(true)}
                  className="h-9 cursor-pointer rounded-xl border-line shadow-none"
                >
                  Move onboarding status
                </Button>
              </Can>
            </>
          ) : undefined
        }
      >
        <EdiFactCard
          title="EDI Trading Partner — Contact Information"
          facts={[
            { label: "Company Name", value: data.partner_name },
            { label: "MC number", value: data.partner_mc_number },
            { label: "Contact Name", value: data.partner_contact_name },
            { label: "Email Address", value: data.partner_contact_email },
            { label: "Phone #", value: data.partner_contact_phone },
            { label: "Requested", value: formatDate(data.created_at) },
          ]}
        />

        <EdiFactCard
          title="The EDI Contact At Your Company"
          facts={[
            { label: "Contact Name", value: data.contact_name },
            { label: "Email Address", value: data.contact_email },
            { label: "Phone #", value: data.contact_phone },
            { label: "Monthly load volume?", value: data.estimated_monthly_loads },
            {
              label: "EDI target date?",
              value: data.target_go_live_date ? formatDate(data.target_go_live_date) : null,
            },
            { label: "What is your SCAC code?", value: data.requester_scac },
            // Who owns the onboarding on our side — distinct from the contact
            // above, which is the person the partner talks to.
            {
              label: "Assignee",
              value: canReassign ? (
                <AssigneeSelect
                  value={data.assignee?.uuid ?? null}
                  onChange={handleReassign}
                  disabled={updateMutation.isPending}
                  variant="ghost"
                  allowNone
                  noneLabel="Unassigned"
                  placeholder="Assign to…"
                />
              ) : (
                data.assignee?.full_name
              ),
              control: canReassign,
            },
          ]}
        />

        <EdiSetupInfoPanel className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface text-sm/5" />

        {data.notes || data.decision_note ? (
          <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-3">
            {data.notes ? (
              <div>
                <h3 className="text-base/6 font-semibold text-label">Notes</h3>
                <p className="text-sm/5 text-label-secondary">{data.notes}</p>
              </div>
            ) : null}
            {data.decision_note ? (
              <div>
                <h3 className="text-base/6 font-semibold text-label">Decision</h3>
                <p className="text-sm/5 text-label-secondary">{data.decision_note}</p>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Figma 3446:44144 — the one block on the card ground, because it is
            the only thing here addressed to the reader rather than describing
            the request. */}
        <section className="rounded-xl border border-line bg-surface-card p-3">
          <h3 className="text-base/6 font-semibold text-label">What&rsquo;s Next?</h3>
          <p className="text-sm/5 text-label-secondary">
            Once the agreement is signed and the setup payment clears, Rooler contacts your trading
            partner to start the EDI setup. You will hear back with an estimated go-live date and a
            training slot for the EDI module in your Rooler account.
          </p>
        </section>
      </EdiDetailModal>

      <SetupRequestStatusDialog
        requestUuid={data.uuid}
        currentStatus={data.status}
        open={statusOpen}
        onOpenChange={setStatusOpen}
      />
      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Withdraw this request?"
        description={`The request for ${data.partner_name} will be marked cancelled. You can ask again later.`}
        confirmLabel="Withdraw"
        isPending={cancelMutation.isPending}
        onConfirm={() =>
          cancelMutation.mutate(data.uuid, {
            onSuccess: () => {
              showSuccessToast("Request withdrawn");
              setCancelOpen(false);
              onOpenChange(false);
            },
            onError: (error) => showErrorToast(getErrorMessage(error)),
          })
        }
      />
    </>
  );
}

export default memo(SetupRequestDetailModal);
