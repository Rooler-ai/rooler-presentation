"use client";

import { useMemo, useState } from "react";

import {
  CompensationFormDialog,
  useCompensationsQuery,
  useDecisionLockedCompensationsByDriver,
  useDeleteCompensationMutation,
} from "@/entities/compensations";
import type {
  ClaimDetailRead,
  ClaimPaymentRead,
  ClaimTaskRead,
  CompensationRead,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { IconCheck, IconEdit02 } from "@/shared/ui/icons";

import { useClaimRefresh } from "../../hooks/use-claim-mutation";
import { useDeleteClaimPayment } from "../../hooks/use-claim-payment-mutations";
import { chargeSummary, outcomeSummary, paymentSummary } from "../../lib/claim-labels";
import { taskSubline } from "../../lib/claim-tasks";
import { reportDeleteError } from "../../lib/write-errors";
import { RemoveAction, TonePill } from "../primitives";
import { ChargeForm, OutcomeForm, PaymentInForm, PaymentOutForm } from "./task-forms";

/** Which inline form is open: `{task}` (new) or `{task}:{record}` (edit). */
export type OpenForm = string | null;

const KIND_BUTTONS: Record<string, { open: string; edit: string; more?: string }> = {
  payment_out: { open: "Record payment", edit: "Edit payment", more: "Record another payment" },
  payment_in: { open: "Record payment", edit: "Edit payment", more: "Record another payment" },
  driver_charge: { open: "Charge driver", edit: "Edit charge", more: "Add another charge" },
  outcome: { open: "Note outcome", edit: "Edit outcome" },
};

export const TEMPLATE_KINDS = new Set(Object.keys(KIND_BUTTONS));

function StatusCircle({ done }: { done: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px]",
        done ? "border-accent-green bg-accent-green text-surface" : "border-label-quaternary",
      )}
    >
      {done ? <IconCheck className="size-3" /> : null}
    </span>
  );
}

/**
 * A template task of the current stage (payment out / in, driver charge,
 * outcome): its records (each payment with Edit and Remove), and the inline
 * form its button opens. Only one form is open on the page at a time
 * (`openForm`). The button hides while the form is open — the form has its
 * own Cancel, and the task dialog its own Close. `onLeave` closes the dialog
 * holding the card (the charge form's payments link).
 */
export function TemplateTaskCard({
  task,
  claim,
  openForm,
  setOpenForm,
  readOnly,
  onLeave,
}: {
  task: ClaimTaskRead;
  claim: ClaimDetailRead;
  openForm: OpenForm;
  setOpenForm: (form: OpenForm) => void;
  readOnly: boolean;
  onLeave?: () => void;
}) {
  const kind = task.kind ?? "generic";
  const done = Boolean(task.done_at);
  const buttons = KIND_BUTTONS[kind] ?? KIND_BUTTONS.outcome!;
  const isOpen = openForm === task.uuid || openForm?.startsWith(`${task.uuid}:`) === true;
  const canReadCharges = useCan(PERMISSIONS.AP_PAYROLL_READ);
  // "Send to payroll" with `direction: "charge"` (the only direction this
  // task sends) records an APPROVED pay decision (handoff 12 §7), so it needs
  // `pay_decision:approve` on top of `ap_payroll:create` (403 otherwise).
  // A reimbursement (`direction: "pay"`) would need `ap_payroll:create` only.
  // Hidden, never disabled.
  const canApprovePayDecisions = useCan(PERMISSIONS.PAY_DECISION_APPROVE);
  const canCreatePayroll = useCan(PERMISSIONS.AP_PAYROLL_CREATE);
  const canSendToPayroll = canApprovePayDecisions && canCreatePayroll;
  const chargesQuery = useCompensationsQuery(
    "claim",
    kind === "driver_charge" && canReadCharges ? claim.uuid : null,
  );
  const charges = (chargesQuery.data ?? []).filter((c) => c.direction === "charge");
  const payments =
    kind === "payment_out" || kind === "payment_in"
      ? (claim.payments ?? []).filter(
          (p) => p.direction === (kind === "payment_out" ? "out" : "in"),
        )
      : [];
  const records = kind === "driver_charge" ? charges.length : payments.length;

  const close = () => setOpenForm(null);
  let toggleLabel = buttons.open;
  if (kind === "outcome" && claim.outcome) toggleLabel = buttons.edit;
  else if (records > 0 && buttons.more) toggleLabel = buttons.more;

  const editingRecord = openForm?.startsWith(`${task.uuid}:`)
    ? openForm.slice(task.uuid.length + 1)
    : null;
  const editingPayment = editingRecord
    ? (payments.find((p) => p.uuid === editingRecord) ?? null)
    : null;

  let form: React.ReactNode = null;
  if (isOpen) {
    if (kind === "payment_out")
      form = (
        <PaymentOutForm key={openForm} claim={claim} payment={editingPayment} onDone={close} />
      );
    else if (kind === "payment_in")
      form = <PaymentInForm key={openForm} claim={claim} payment={editingPayment} onDone={close} />;
    else if (kind === "driver_charge")
      form = <ChargeForm claim={claim} onDone={close} onLeave={onLeave} />;
    else if (kind === "outcome") form = <OutcomeForm claim={claim} onDone={close} />;
  }

  return (
    <li
      className={cn(
        "rounded-[10px] border bg-surface-secondary",
        isOpen ? "border-accent-violet/40" : "border-line",
      )}
    >
      <div className="flex gap-3 px-3.5 pt-3.5 pb-2">
        <StatusCircle done={done} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-label">{task.title}</h3>
            {task.optional ? (
              <span className="inline-flex h-5 items-center rounded-full bg-surface-tertiary px-2 text-xs text-label-secondary">
                Optional
              </span>
            ) : null}
          </div>
          {taskSubline(task) ? (
            <p className="text-[13px] text-label-secondary">{taskSubline(task)}</p>
          ) : null}
          {task.note ? <p className="text-[13px] text-label-secondary">{task.note}</p> : null}
          {kind === "outcome" && claim.outcome ? (
            <p className="text-[13px] text-accent-green">{outcomeSummary(claim.outcome)}</p>
          ) : null}
          {payments.length > 0 ? (
            <PaymentRows
              claimUuid={claim.uuid}
              payments={payments}
              readOnly={readOnly}
              onEdit={(p) => setOpenForm(`${task.uuid}:${p.uuid}`)}
            />
          ) : null}
          {kind === "driver_charge" && charges.length > 0 ? (
            <ChargeRows claimUuid={claim.uuid} charges={charges} readOnly={readOnly} />
          ) : null}
        </div>
      </div>
      {readOnly || isOpen || (kind === "driver_charge" && !canSendToPayroll) ? (
        <div className="pb-1.5" />
      ) : (
        <div className="px-3.5 pb-3.5 pl-12">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setOpenForm(task.uuid)}
          >
            {toggleLabel}
          </Button>
        </div>
      )}
      {form}
    </li>
  );
}

function PaymentRows({
  claimUuid,
  payments,
  readOnly,
  onEdit,
}: {
  claimUuid: string;
  payments: ClaimPaymentRead[];
  readOnly: boolean;
  onEdit: (payment: ClaimPaymentRead) => void;
}) {
  const remove = useDeleteClaimPayment(claimUuid);
  return (
    <ul className="flex flex-col gap-1" aria-label="Payments">
      {payments.map((payment) => (
        <li key={payment.uuid} className="flex items-center gap-1 text-[13px] text-accent-green">
          {/* "· paid by our insurer" on our insurer's money (handoff 12 §7). */}
          <span className="min-w-0 flex-1">{paymentSummary(payment)}</span>
          {readOnly ? null : (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Edit payment"
                title="Edit payment"
                className="text-label-secondary"
                onClick={() => onEdit(payment)}
              >
                <IconEdit02 />
              </Button>
              <RemoveAction
                label="Remove payment"
                title="Remove this payment?"
                description={paymentSummary(payment)}
                isPending={remove.isPending}
                onConfirm={(done) =>
                  remove.mutate(payment.uuid, {
                    onSuccess: done,
                    onError: (error) => {
                      done();
                      reportDeleteError(error, "Couldn't remove the payment");
                    },
                  })
                }
              />
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

function ChargeRows({
  claimUuid,
  charges,
  readOnly,
}: {
  claimUuid: string;
  charges: CompensationRead[];
  readOnly: boolean;
}) {
  const canEdit = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  const canDelete = useCan(PERMISSIONS.AP_PAYROLL_DELETE);
  const [editing, setEditing] = useState<CompensationRead | null>(null);
  const remove = useDeleteCompensationMutation("claim", claimUuid);
  const refresh = useClaimRefresh(claimUuid);
  const refreshClaim = () => void refresh().catch(logger.captureException);
  // A charge "Send to payroll" wrote is an approved `damage_share` decision
  // (handoff 12 §7): editing or removing it is refused with a 409, so those
  // rows show no Edit / Remove (reopen or reverse the decision instead).
  const driverUuids = useMemo(
    () => charges.flatMap((charge) => (charge.driver?.uuid ? [charge.driver.uuid] : [])),
    [charges],
  );
  const locked = useDecisionLockedCompensationsByDriver(driverUuids, "damage_share");

  return (
    <>
      <ul className="flex flex-col gap-1" aria-label="Driver charges">
        {charges.map((charge) => (
          <li key={charge.uuid} className="flex items-center gap-1 text-[13px] text-accent-green">
            <span className="min-w-0 flex-1">{chargeSummary(charge)}</span>
            {charge.status !== "pending" ? (
              <TonePill tone="neutral" className="h-5 px-2">
                {charge.status === "settled" ? "Collected" : "On payroll"}
              </TonePill>
            ) : null}
            {locked.has(charge.uuid) ? (
              <TonePill tone="neutral" className="h-5 px-2">
                Pay decision
              </TonePill>
            ) : null}
            {!readOnly && canEdit && charge.status === "pending" && !locked.has(charge.uuid) ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Edit charge"
                title="Edit charge"
                className="text-label-secondary"
                onClick={() => setEditing(charge)}
              >
                <IconEdit02 />
              </Button>
            ) : null}
            {!readOnly && canDelete && !locked.has(charge.uuid) ? (
              <RemoveAction
                label="Remove charge"
                title="Remove this charge?"
                description={chargeSummary(charge)}
                isPending={remove.isPending}
                onConfirm={(done) =>
                  remove.mutate(charge.uuid, {
                    onSuccess: () => {
                      done();
                      refreshClaim();
                    },
                    onError: (error) => {
                      done();
                      reportDeleteError(error, "Couldn't remove the charge");
                    },
                  })
                }
              />
            ) : null}
          </li>
        ))}
      </ul>
      <CompensationFormDialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (open) return;
          setEditing(null);
          refreshClaim();
        }}
        mode="edit"
        source="claim"
        sourceUuid={claimUuid}
        compensation={editing}
      />
    </>
  );
}
