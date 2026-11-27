"use client";

import { showApiErrorToast, showErrorToast } from "@/shared/ui/toast-helpers";

import { useCallback } from "react";
import { toast } from "sonner";

import type { ArInvoiceRead } from "@/shared/api/generated/models";
import { breadcrumb, getApiErrorMessage, httpStatusOf, reportMessage } from "@/shared/lib";

import { resolveApiErrorMessage } from "../lib/resolve-api-error-message";
import type { ArBatchLoadEditableInvoiceStatus } from "../model/load-invoice-status-config";
import {
  useBulkUpdateArBatchLoadsMutation,
  useDetachLoadFromArBatchMutation,
  useMarkArBatchLoadsDeliveredMutation,
  useResendArBatchLoadsMutation,
} from "./use-ar-batch-load-mutations";

/**
 * Bulk actions over the checked load lines of one batch — resend, mark delivered,
 * set invoice status, remove — extracted from `ArBatchLoadsPanel`. Every handler
 * takes the current selection plus a `clear` callback and clears it on success.
 */
export function useArBatchLoadBulkActions(batchUuid: string) {
  const { mutateAsync: detachLoadFromBatchAsync, isPending: isDetachPending } =
    useDetachLoadFromArBatchMutation();

  const { mutate: bulkUpdateArBatchLoads, isPending: isBulkUpdatingLoads } =
    useBulkUpdateArBatchLoadsMutation();

  const { mutateAsync: resendArBatchLoads, isPending: isResendPending } =
    useResendArBatchLoadsMutation();
  const { mutateAsync: markArBatchLoadsDelivered, isPending: isMarkDeliveredPending } =
    useMarkArBatchLoadsDeliveredMutation();

  /**
   * Re-ship the checked lines that never made it. Only undelivered loads are sent —
   * the backend 409s on a selection containing one that already went out, so the
   * filter here is what lets you keep a mixed selection and still act.
   */
  const handleResendLoads = useCallback(
    async (loads: ArInvoiceRead[], clear: () => void) => {
      const loadUuids = loads.filter((load) => !load.is_delivered).map((load) => load.load.uuid);
      if (!loadUuids.length) return;
      try {
        await resendArBatchLoads({ batchUuid, data: { load_uuids: loadUuids } });
        clear();
      } catch (error) {
        showErrorToast(resolveApiErrorMessage(error, "Failed to resend invoices"));
      }
    },
    [batchUuid, resendArBatchLoads],
  );

  /** Same selection rule, but asserting the invoices were handled outside the system. */
  const handleMarkLoadsDelivered = useCallback(
    async (loads: ArInvoiceRead[], clear: () => void) => {
      const loadUuids = loads.filter((load) => !load.is_delivered).map((load) => load.load.uuid);
      if (!loadUuids.length) return;
      try {
        await markArBatchLoadsDelivered({ batchUuid, data: { load_uuids: loadUuids } });
        toast.success(
          loadUuids.length === 1 ? "Load marked as delivered." : "Loads marked as delivered.",
        );
        clear();
      } catch (error) {
        showErrorToast(resolveApiErrorMessage(error, "Failed to mark loads as delivered"));
      }
    },
    [batchUuid, markArBatchLoadsDelivered],
  );

  /** Set one invoice status on the checked lines — a single call for the whole selection. */
  const handleBulkLoadInvoiceStatus = useCallback(
    (status: ArBatchLoadEditableInvoiceStatus, loads: ArInvoiceRead[], clear: () => void) => {
      const loadUuids = loads.map((load) => load.load.uuid);
      if (!loadUuids.length) return;
      if (loads.every((load) => load.load_invoice_status === status)) return;

      bulkUpdateArBatchLoads(
        { batchUuid, data: { load_uuids: loadUuids, load_invoice_status: status } },
        {
          onSuccess: () => clear(),
          onError: (error) =>
            showErrorToast(resolveApiErrorMessage(error, "Failed to update invoice status")),
        },
      );
    },
    [batchUuid, bulkUpdateArBatchLoads],
  );

  /**
   * Remove the checked lines from the batch. `DELETE …/loads/{uuid}` is per-load with no bulk
   * variant, so this fans out. Each HTTP failure is already reported by the interceptor /
   * MutationCache; what those events cannot show is the shape of the fan-out, so a partial
   * or total failure adds ONE summary event with the failed load ids + statuses (F073) and
   * one toast that says how many were left behind and why.
   */
  const handleBulkRemoveLoads = useCallback(
    async (loads: ArInvoiceRead[], clear: () => void) => {
      const results = await Promise.allSettled(
        loads.map((load) => detachLoadFromBatchAsync({ batchUuid, loadUuid: load.load.uuid })),
      );
      const failed = results.flatMap((result, index) =>
        result.status === "rejected"
          ? [{ loadUuid: loads[index]?.load.uuid, reason: result.reason as unknown }]
          : [],
      );
      if (failed.length) {
        const reasons = failed.map(({ loadUuid, reason }) => ({
          loadUuid,
          status: httpStatusOf(reason) ?? null,
          error: reason instanceof Error ? reason.name : typeof reason,
        }));
        breadcrumb(
          "ar-batch.bulk-remove",
          `${failed.length} of ${loads.length} loads could not be removed`,
          { batchUuid, reasons },
          "error",
        );
        reportMessage("AR batch bulk remove: some loads could not be detached", {
          tags: { flow: "ar_batch_bulk_remove", partial: failed.length < loads.length },
          fingerprint: ["ar-batch-bulk-remove", String(reasons[0]?.status ?? "none")],
          extra: { batchUuid, total: loads.length, failedCount: failed.length, reasons },
        });

        if (failed.length === loads.length) {
          showApiErrorToast(failed[0]?.reason, "Could not remove the loads from the batch.");
        } else {
          // Per-load reasons collapse to the distinct backend messages (usually one).
          const distinctReasons = Array.from(
            new Set(failed.map(({ reason }) => getApiErrorMessage(reason, ""))),
          ).filter(Boolean);
          const summary = `${failed.length} of ${loads.length} loads could not be removed`;
          showErrorToast(
            distinctReasons.length ? `${summary}: ${distinctReasons.join("; ")}` : `${summary}.`,
          );
        }
      }
      if (failed.length < loads.length) clear();
    },
    [batchUuid, detachLoadFromBatchAsync],
  );

  return {
    handleResendLoads,
    handleMarkLoadsDelivered,
    handleBulkLoadInvoiceStatus,
    handleBulkRemoveLoads,
    isResendPending,
    isMarkDeliveredPending,
    /** A detach fan-out is in flight — keeps the remove confirmation open and spinning. */
    isRemovePending: isDetachPending,
    /** Any of the four bulk mutations in flight — disables every selection-bar button. */
    isBulkBusy: isBulkUpdatingLoads || isDetachPending || isResendPending || isMarkDeliveredPending,
  };
}
