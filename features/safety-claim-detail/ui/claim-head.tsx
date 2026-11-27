"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { SafetyToneChip } from "@/entities/safety";
import {
  claimsCloseClaim,
  claimsGetClaimCloseCheck,
  claimsReopenClaim,
} from "@/shared/api/generated/claims/claims";
import type { ClaimDetailRead } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { FormModal, FormModalFooter, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconCheck } from "@/shared/ui/icons";

import { claimDetailKeys } from "../api/query-keys";
import { useClaimMutation } from "../hooks/use-claim-mutation";
import {
  claimStatusChip,
  isClaimClosed,
  isDriverInjury,
  isRecoveryClaim,
  outcomeLabel,
} from "../lib/claim-labels";
import { reportWriteError } from "../lib/write-errors";
import { FormErrors } from "./primitives";
import { AmberNote, CARGO_ACK_LINE, OpenTasksList } from "./stage-dialogs";

const OPTIONAL_TASKS_PREFIX = "Optional tasks left open";

/**
 * Beside the claim number: its status — Open (purple), Closed (green),
 * Reopened (amber) — and "Driver injury" on an injury claim.
 */
export function ClaimStatusChips({ claim }: { claim: ClaimDetailRead }) {
  const status = claimStatusChip(claim);
  return (
    <>
      <SafetyToneChip label={status.label} tone={status.tone} />
      {isDriverInjury(claim) ? <SafetyToneChip label="Driver injury" tone="neutral" /> : null}
    </>
  );
}

/** The header's action: "Close claim" (open) or "Reopen claim" (closed). */
export function ClaimHeadActions({
  claim,
  onResolve,
  onReopen,
}: {
  claim: ClaimDetailRead;
  onResolve: () => void;
  onReopen: () => void;
}) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  if (!canUpdate) return null;
  return isClaimClosed(claim) ? (
    <Button
      variant="outline"
      className="h-9 rounded-xl border-line px-3 shadow-none"
      onClick={onReopen}
    >
      Reopen claim
    </Button>
  ) : (
    <Button className="h-9 gap-1.5 rounded-xl px-3 shadow-none" onClick={onResolve}>
      <IconCheck className="size-4" />
      Close claim
    </Button>
  );
}

/** The block a recovery claim closes on until something came in or a denial is recorded. */
const RECOVERY_ANSWER_BLOCK = "Record what was received, or say why nothing was.";
/** The block of a claim with no settlement outcome. */
const OUTCOME_BLOCK_PREFIX = "Note the settlement outcome";
/** Warnings the dialog shows in its own words (the task list, the cargo line). */
const REQUIRED_TASKS_PREFIX = "Required tasks left open";

/**
 * "Close this claim?" — from the header's Close claim or the stepper's › past the last
 * stage. It reads the backend's preflight (`GET …/close-check`, the rule the
 * close itself applies): the open required tasks by stage, the optional ones,
 * the cargo acknowledgment, and while `can_close` is false the blocks, with
 * Close off. Each kind of claim gets its own way out of a block: "Note the
 * outcome" (the settlement outcome form), "Record their answer" (a recovery
 * claim), "Open Main" (an injury claim's OSHA / duty / medical items).
 * The backend leaves "Charge the driver" out when the driver's share is none
 * (handoff 46).
 */
export function CloseClaimDialog({
  claim,
  open,
  onOpenChange,
  onNoteOutcome,
  onOpenMain,
  onRecordRecoveryAnswer,
}: {
  claim: ClaimDetailRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Open the "Note the settlement outcome" form. */
  onNoteOutcome: () => void;
  /** Driver injury: go to the Main tab, where the blocking items are recorded. */
  onOpenMain: () => void;
  /**
   * Recovery claims: open the form that records the other side's answer
   * (money received, or a denial). Without it the button doesn't show.
   */
  onRecordRecoveryAnswer?: () => void;
}) {
  const scopeKey = useScopeKey();
  const query = useQuery({
    // Under the claim's detail key: every claim write invalidates it.
    queryKey: [...claimDetailKeys.detail(scopeKey, claim.uuid), "close-check"],
    queryFn: ({ signal }) => claimsGetClaimCloseCheck(claim.uuid, { signal }),
    enabled: open && Boolean(scopeKey),
    staleTime: 0,
    // The detail carries the same object: shown at once, replaced by the fresh one.
    placeholderData: claim.close_check ?? undefined,
  });
  const check = query.data ?? null;
  const canClose = Boolean(check?.can_close);
  const blocks = check?.blocks ?? [];
  const injury = isDriverInjury(claim);
  const recovery = isRecoveryClaim(claim);
  const warnings = (check?.warnings ?? []).filter(
    (w) =>
      !w.startsWith(REQUIRED_TASKS_PREFIX) && !(check?.cargo_ack_required && w.includes("370.5")),
  );
  const asksOutcome = !injury && !recovery && !check?.outcome && !check?.outcome_from_answers;
  const needsRecoveryAnswer = recovery && blocks.includes(RECOVERY_ANSWER_BLOCK);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const close = useClaimMutation(claim.uuid, () => claimsCloseClaim(claim.uuid), {
    toDetail: (result) => result.claim,
    areas: ["incident_files"],
  });

  const handleOpenChange = (next: boolean) => {
    if (close.isPending) return;
    if (!next) setInlineError(null);
    onOpenChange(next);
  };

  const handleClose = () => {
    setInlineError(null);
    close.mutate(undefined, {
      onSuccess: () => {
        showSuccessToast("Claim closed");
        onOpenChange(false);
      },
      onError: (error) => reportWriteError(error, "Couldn't close the claim", setInlineError),
    });
  };

  // The outcome block has its own button below; other blocks are listed as sent.
  const shownBlocks = blocks.filter((b) => !(asksOutcome && b.startsWith(OUTCOME_BLOCK_PREFIX)));

  return (
    <FormModal
      open={open}
      onOpenChange={handleOpenChange}
      title="Close this claim?"
      footer={
        <FormModalFooter
          onCancel={() => handleOpenChange(false)}
          onSubmit={handleClose}
          submitLabel="Close claim"
          pendingLabel="Closing…"
          cancelLabel="Keep it open"
          isPending={close.isPending}
          submitDisabled={!check || !canClose || query.isFetching}
        />
      }
    >
      <div className="flex flex-col gap-3 text-sm">
        {!check ? (
          query.isError ? (
            <FormErrors
              errors={[
                getApiErrorMessage(query.error, "Couldn't check whether the claim can close."),
              ]}
            />
          ) : (
            <div className="flex flex-col gap-2" aria-busy>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          )
        ) : (
          <>
            {check.outcome_from_answers && check.outcome ? (
              <p className="text-label">Closes as {outcomeLabel(check.outcome)}.</p>
            ) : !injury && check.outcome_line ? (
              <p className="text-label">{check.outcome_line}</p>
            ) : null}
            {asksOutcome ? (
              <div className="flex flex-col items-start gap-2">
                <p className="text-accent-orange">
                  Note the settlement outcome first. The claim file keeps it.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-xl border-line px-3 shadow-none"
                  onClick={onNoteOutcome}
                >
                  Note the outcome
                </Button>
              </div>
            ) : null}
            {shownBlocks.length > 0 ? (
              <div className="flex flex-col items-start gap-2">
                <ul className="flex flex-col gap-1 text-accent-red">
                  {shownBlocks.map((block) => (
                    <li key={block}>{block}</li>
                  ))}
                </ul>
                {injury ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 rounded-xl border-line px-3 shadow-none"
                    onClick={onOpenMain}
                  >
                    Open Main
                  </Button>
                ) : null}
                {needsRecoveryAnswer && onRecordRecoveryAnswer ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 rounded-xl border-line px-3 shadow-none"
                    onClick={onRecordRecoveryAnswer}
                  >
                    Record their answer
                  </Button>
                ) : null}
              </div>
            ) : null}
            <OpenTasksList tasks={check.open_required_tasks ?? []} />
            {check.cargo_ack_required ? <AmberNote>{CARGO_ACK_LINE}</AmberNote> : null}
            {warnings.map((warning) => (
              <p
                key={warning}
                className={
                  warning.startsWith(OPTIONAL_TASKS_PREFIX)
                    ? "text-label-secondary"
                    : "text-accent-orange"
                }
              >
                {warning}
              </p>
            ))}
          </>
        )}
        <FormErrors errors={[inlineError]} />
      </div>
    </FormModal>
  );
}

/** "Reopen claim" with an optional reason (logged with "Back in {stage}."). */
export function ReopenDialog({
  claimUuid,
  open,
  onOpenChange,
}: {
  claimUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [reason, setReason] = useState("");
  const [inlineError, setInlineError] = useState<string | null>(null);
  const reopen = useClaimMutation(
    claimUuid,
    (body: { reason: string | null }) => claimsReopenClaim(claimUuid, body),
    { toDetail: (detail) => detail, areas: ["incident_files"] },
  );

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setReason("");
      setInlineError(null);
    }
    onOpenChange(next);
  };

  const submit = () => {
    setInlineError(null);
    reopen.mutate(
      { reason: reason.trim() || null },
      {
        onSuccess: () => {
          showSuccessToast("Claim reopened");
          handleOpenChange(false);
        },
        onError: (error) => reportWriteError(error, "Couldn't reopen the claim", setInlineError),
      },
    );
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!reopen.isPending) handleOpenChange(next);
      }}
      title="Reopen claim"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          onCancel={() => handleOpenChange(false)}
          onSubmit={submit}
          submitLabel="Reopen claim"
          pendingLabel="Reopening…"
          isPending={reopen.isPending}
        />
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-label-secondary">
          The claim goes back to its last stage before Closed.
        </p>
        <label htmlFor="claim-reopen-reason" className="text-[13px] text-label-secondary">
          Why reopen it (optional)
        </label>
        <Textarea
          id="claim-reopen-reason"
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="bg-surface-secondary"
        />
        <FormErrors errors={[inlineError]} />
      </div>
    </FormModal>
  );
}
