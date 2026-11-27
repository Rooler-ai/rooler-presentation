"use client";

import {
  CheckCircle,
  Download,
  ExternalLink,
  FileCheck,
  Loader2,
  RotateCcw,
  Trash2,
} from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { ButtonsGroup, ButtonsGroupItem } from "@/shared/ui/buttons-group";
import { IconShare06 } from "@/shared/ui/icons";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import type { ArBatchRead, ArBatchSummaryRead } from "@/shared/api/generated/models";

import { canRegisterPayment } from "../lib/ar-batch-permissions";
import { getArBatchFactorUuid } from "../lib/ar-batch-factor-uuid";
import { isArBatchIntegrationConnected } from "../lib/ar-batch-integration-connected";

/** Smallest shape the loads panel and its toolbar need from a batch row. */
export type ArBatchLike = Pick<
  ArBatchRead | ArBatchSummaryRead,
  "uuid" | "status" | "company" | "company_factor"
>;

/** What "Send to Posting" hands to an interstitial (e.g. the email dialog) instead of posting. */
export interface ArBatchSendToPostingContext {
  batchUuid: string;
  /**
   * The batch's company — the integrations settings page is per company, so a
   * "Connect Integration" link from the dialog pins the selection to this one
   * instead of inheriting a several / all selection.
   */
  companyUuid: string | null;
  /** From batch list `company_factor.uuid` / `company_factor_uuid`. */
  factorUuid: string | null;
  /** From batch list `company_factor.is_connected` (no extra request). */
  integrationConnected: boolean;
  continueWithDirectPost: () => void;
}

export interface ArBatchToolbarLabelledActionsProps {
  batch: ArBatchLike;
  batchUuid: string;
  batchActionBusy: boolean;
  isPostPending: boolean;
  isMarkInvoicedPending: boolean;
  isRecallPending: boolean;
  isMarkPaidPending: boolean;
  onPostBatch: () => void;
  onMarkBatchAsInvoiced: () => void;
  onRecallBatch: () => void;
  /** Opens the mark-as-paid confirm dialog (the mutation runs on confirm, not here). */
  onMarkPaidClick: () => void;
  onSendToPosting?: (ctx: ArBatchSendToPostingContext) => void;
}

/**
 * Labelled batch actions. Passed as `renderToolbarRight` so the toolbar hides them while
 * rows are checked — the selection bar takes over that space (and would otherwise repeat
 * "Add Partial Payment" / "Mark as paid").
 */
export function ArBatchToolbarLabelledActions({
  batch,
  batchUuid,
  batchActionBusy,
  isPostPending,
  isMarkInvoicedPending,
  isRecallPending,
  isMarkPaidPending,
  onPostBatch,
  onMarkBatchAsInvoiced,
  onRecallBatch,
  onMarkPaidClick,
  onSendToPosting,
}: ArBatchToolbarLabelledActionsProps) {
  // Every lifecycle move here is a batch update — keep the buttons visible,
  // disabled, when the role lacks it.
  const canUpdate = useCan(PERMISSIONS.AR_BATCH_UPDATE);
  const disabled = batchActionBusy || !canUpdate;
  return (
    <div className="flex shrink-0 items-center gap-2">
      {batch.status === "pending" ? (
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          aria-label="Send to Posting"
          disabled={disabled}
          onClick={() =>
            onSendToPosting
              ? onSendToPosting({
                  batchUuid,
                  companyUuid: batch.company?.uuid ?? null,
                  factorUuid: getArBatchFactorUuid(batch),
                  integrationConnected: isArBatchIntegrationConnected(batch.company_factor),
                  continueWithDirectPost: onPostBatch,
                })
              : onPostBatch()
          }
        >
          {isPostPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <IconShare06 className="h-4 w-4" aria-hidden />
          )}
          <span className="hidden sm:inline">Send to Posting</span>
        </Button>
      ) : null}
      {/* Same pending-only window as Send to Posting, and deliberately beside it: the
          two are the batch's exits. This one renders the invoices and closes the batch
          without any transport — for invoices that leave by a route we don't drive. */}
      {batch.status === "pending" ? (
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          aria-label="Mark as Invoiced"
          title="Render invoices and close the batch without sending it anywhere"
          disabled={disabled}
          onClick={onMarkBatchAsInvoiced}
        >
          {isMarkInvoicedPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <FileCheck className="h-4 w-4" aria-hidden />
          )}
          <span className="hidden sm:inline">Mark as Invoiced</span>
        </Button>
      ) : null}
      {/* `mark-as-paid` is the only user-initiated batch status action, and the backend
          accepts it only once the packet is out (`ArBatchStatus.payment_states`). There is
          no batch-level partial payment any more — that lives on the load line as
          `short_paid`, via the selection bar's "Add Partial Payment". */}
      {canRegisterPayment(batch.status) ? (
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          aria-label="Mark as paid"
          disabled={disabled}
          onClick={onMarkPaidClick}
        >
          {isMarkPaidPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <CheckCircle className="h-4 w-4" aria-hidden />
          )}
          <span className="hidden sm:inline">Mark as paid</span>
        </Button>
      ) : null}
      {/* Recall applies to every batch that has left `pending` — there is nothing to
          revert on a batch that is still being assembled. The backend no longer refuses
          it in any post-`pending` state, `paid` included, and it now preserves each
          line's `invoice_amount`. */}
      {batch.status !== "pending" ? (
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          aria-label="Recall"
          disabled={disabled}
          onClick={onRecallBatch}
        >
          {isRecallPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <RotateCcw className="h-4 w-4" aria-hidden />
          )}
          <span className="hidden sm:inline">Recall</span>
        </Button>
      ) : null}
    </div>
  );
}

export interface ArBatchToolbarIconActionsProps {
  batch: ArBatchLike | null;
  batchActionBusy: boolean;
  isDeleteBatchPending: boolean;
  onDeleteBatch: () => void;
  onExportBatch?: () => void;
  isExportDisabled?: boolean;
  onDetach?: () => void;
}

/**
 * Icon-only batch actions (Figma keeps them in one segmented control, separate from the
 * labelled ones). These stay visible while rows are checked, so they live in the toolbar's
 * end slot rather than the selection-aware right slot.
 */
export function ArBatchToolbarIconActions({
  batch,
  batchActionBusy,
  isDeleteBatchPending,
  onDeleteBatch,
  onExportBatch,
  isExportDisabled,
  onDetach,
}: ArBatchToolbarIconActionsProps) {
  const canDelete = useCan(PERMISSIONS.AR_BATCH_DELETE);
  const showDelete = batch?.status === "pending" && canDelete;
  return batch && (showDelete || onExportBatch || onDetach) ? (
    <ButtonsGroup className="shrink-0">
      {showDelete ? (
        <ButtonsGroupItem
          aria-label="Delete Batch"
          title="Delete Batch"
          disabled={batchActionBusy}
          onClick={onDeleteBatch}
        >
          {isDeleteBatchPending ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Trash2 aria-hidden />
          )}
        </ButtonsGroupItem>
      ) : null}
      {onExportBatch ? (
        <ButtonsGroupItem
          aria-label="Export batch"
          title="Export batch"
          disabled={isExportDisabled}
          onClick={onExportBatch}
        >
          <Download aria-hidden />
        </ButtonsGroupItem>
      ) : null}
      {onDetach ? (
        <ButtonsGroupItem aria-label="View Detach" title="View Detach" onClick={onDetach}>
          <ExternalLink aria-hidden />
        </ButtonsGroupItem>
      ) : null}
    </ButtonsGroup>
  ) : null;
}
