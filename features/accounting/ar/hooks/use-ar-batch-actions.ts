"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useCallback } from "react";

import { cancelArBatchPostingTasks } from "../lib/ar-batch-posting-tasks";
import { resolveApiErrorMessage } from "../lib/resolve-api-error-message";
import {
  useDeleteArBatchMutation,
  useMarkArBatchAsInvoicedMutation,
  useMarkArBatchAsPaidMutation,
  usePostArBatchMutation,
  useRecallArBatchMutation,
} from "./use-ar-batch-mutations";

export interface UseArBatchActionsParams {
  batchUuid: string;
  /** The `/post` mutation succeeded; parent may want to start polling status. */
  onPostStarted?: (batchUuid: string) => void;
  /** The `/recall` mutation succeeded. */
  onRecalled?: (batchUuid: string) => void;
  /** The batch was deleted; parent must navigate / close window / clear selection. */
  onDeleted?: (batchUuid: string) => void;
  /** `mark-as-paid` succeeded — the host closes its confirm dialog here. */
  onMarkedPaid?: () => void;
}

/**
 * Batch lifecycle actions — post / mark-as-invoiced / recall / delete / mark-as-paid —
 * with per-batch pending flags, extracted from `ArBatchLoadsPanel`. Errors surface as
 * toasts here; success side effects are the caller's via the `on*` callbacks.
 */
export function useArBatchActions({
  batchUuid,
  onPostStarted,
  onRecalled,
  onDeleted,
  onMarkedPaid,
}: UseArBatchActionsParams) {
  const { mutate: deleteArBatch, isPending: isDeleteBatchPending } = useDeleteArBatchMutation();

  const {
    mutate: postArBatch,
    isPending: isPostBatchPending,
    variables: postBatchVariables,
  } = usePostArBatchMutation();

  const {
    mutate: markArBatchAsInvoiced,
    isPending: isMarkInvoicedBatchPending,
    variables: markInvoicedBatchVariables,
  } = useMarkArBatchAsInvoicedMutation();
  const {
    mutate: recallArBatch,
    isPending: isRecallBatchPending,
    variables: recallBatchVariables,
  } = useRecallArBatchMutation();

  const { mutate: markArBatchAsPaid, isPending: isMarkPaidPending } =
    useMarkArBatchAsPaidMutation();

  const handlePostBatch = useCallback(() => {
    postArBatch(batchUuid, {
      onSuccess: () => {
        onPostStarted?.(batchUuid);
      },
      onError: (error) => {
        showErrorToast(resolveApiErrorMessage(error, "Failed to send batch to posting"));
      },
    });
  }, [batchUuid, postArBatch, onPostStarted]);

  /**
   * Close the batch out with real invoices but no transport. Ends `posted` with
   * every line `invoiced`, streaming progress through the same posting task as a
   * normal post — so the button leads straight into the existing progress UI.
   */
  const handleMarkBatchAsInvoiced = useCallback(() => {
    markArBatchAsInvoiced(batchUuid, {
      onError: (error) => {
        showErrorToast(resolveApiErrorMessage(error, "Failed to mark batch as invoiced"));
      },
    });
  }, [batchUuid, markArBatchAsInvoiced]);

  const handleRecallBatch = useCallback(() => {
    recallArBatch(batchUuid, {
      onSuccess: () => {
        cancelArBatchPostingTasks(batchUuid);
        onRecalled?.(batchUuid);
      },
      onError: (error) => {
        showErrorToast(resolveApiErrorMessage(error, "Failed to recall batch"));
      },
    });
  }, [batchUuid, recallArBatch, onRecalled]);

  const handleDeleteBatch = useCallback(() => {
    deleteArBatch(batchUuid, {
      onSuccess: () => {
        cancelArBatchPostingTasks(batchUuid);
        onDeleted?.(batchUuid);
      },
      onError: (error) => {
        showErrorToast(resolveApiErrorMessage(error, "Failed to delete batch"));
      },
    });
  }, [batchUuid, deleteArBatch, onDeleted]);

  /** The confirm dialog asks whether to settle the load lines too (`sync_loads`). */
  const handleConfirmMarkPaid = useCallback(
    (syncLoads: boolean) => {
      markArBatchAsPaid(
        { batchUuid, body: { sync_loads: syncLoads } },
        {
          onSuccess: () => onMarkedPaid?.(),
          onError: (error) => {
            showErrorToast(resolveApiErrorMessage(error, "Failed to mark batch as paid"));
          },
        },
      );
    },
    [batchUuid, markArBatchAsPaid, onMarkedPaid],
  );

  // `variables` scoping: these mutations key on the raw uuid, so a sibling panel
  // posting a different batch must not light this one's spinner.
  const isPostPending = isPostBatchPending && postBatchVariables === batchUuid;
  const isMarkInvoicedPending =
    isMarkInvoicedBatchPending && markInvoicedBatchVariables === batchUuid;
  const isRecallPending = isRecallBatchPending && recallBatchVariables === batchUuid;

  const batchActionBusy =
    isPostPending ||
    isMarkInvoicedPending ||
    isRecallPending ||
    isDeleteBatchPending ||
    isMarkPaidPending;

  return {
    handlePostBatch,
    handleMarkBatchAsInvoiced,
    handleRecallBatch,
    handleDeleteBatch,
    handleConfirmMarkPaid,
    isPostPending,
    isMarkInvoicedPending,
    isRecallPending,
    isDeleteBatchPending,
    isMarkPaidPending,
    batchActionBusy,
  };
}
