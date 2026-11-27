"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  AccountingSyncDialog,
  withAccountingSyncColumn,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { Button } from "@/shared/ui/components/button";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { ConfirmDialog, DataGridTable, PdfViewerSheet } from "@/shared/ui";
import {
  QueryFilterButton,
  QueryFilterPanel,
  QueryQuickFilters,
  activeFieldCount,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";
import { accountingArInvoicesInvoicesQueryConfig } from "@/shared/api/generated/accounting-—-ar-invoices/accounting-—-ar-invoices";

import type { ArInvoiceRead } from "@/shared/api/generated/models";

import { getArBatchFactorUuid } from "../lib/ar-batch-factor-uuid";
import { resolveApiErrorMessage } from "../lib/resolve-api-error-message";
import { useArInvoiceListAccountingSync } from "../hooks/use-ar-accounting-sync";
import { useArBatchActions } from "../hooks/use-ar-batch-actions";
import { useArBatchLoadBulkActions } from "../hooks/use-ar-batch-load-bulk-actions";
import { useArBatchLoadsQuery } from "../hooks/use-ar-batch-loads-query";
import { useArBatchQuery } from "../hooks/use-ar-batches-query";
import { getArLoadInvoicePdf } from "../api/load-invoice-pdf";
import { getArBatchLoadsColumns } from "./ar-batch-loads-columns";
import { ArBatchLoadPaymentDialog } from "./ar-batch-load-payment-dialog";
import { ArBatchLoadsBulkBar } from "./ar-batch-loads-bulk-bar";
import { ArBatchStatusChangeConfirmDialog } from "./ar-batch-status-change-confirm-dialog";
import {
  ArBatchToolbarIconActions,
  ArBatchToolbarLabelledActions,
  type ArBatchLike,
  type ArBatchSendToPostingContext,
} from "./ar-batch-toolbar-actions";

/**
 * Quick filters this panel deliberately leaves out of the toolbar row, which
 * carries only the dimensions an operator scans a batch by — invoice status and
 * customer. Both stay available in the filter panel.
 */
const AR_BATCH_LOADS_QUICK_FILTER_EXCLUDE = ["created_at", "batch.status"];

/** What Resend hands to the host's method dialog instead of resending straight away. */
export interface ArBatchResendLinesContext {
  batchUuid: string;
  factorUuid: string | null;
  /** The undelivered lines of the selection — exactly what will be resent. */
  loadUuids: string[];
  /** Run once a resend has been dispatched, to drop the table's checkboxes. */
  clearSelection: () => void;
}

export interface ArBatchLoadsPanelProps {
  batchUuid: string;
  /** Pre-fetched batch summary (avoids an extra request when the list already has it). */
  batch?: ArBatchLike | null;
  loadsPageSize?: number;
  /** Suffix appended to the table id so two instances of the panel don't collide. */
  tableIdSuffix?: string;
  /**
   * Leading item of the toolbar's left cluster, ahead of the filter button and
   * the quick filters. The panel has no title of its own — hosts that need one
   * (Batch history passes its back button) put it here.
   */
  renderToolbarLeft?: React.ReactNode;
  /**
   * Extra toolbar buttons, rendered beside the batch actions (Recall / Mark as paid / …).
   * Batch-level affordances the panel doesn't own live here — the Batch history detail
   * passes "Add note" and "Export", both of which act on the batch, not on these rows.
   */
  extraToolbarActions?: React.ReactNode;
  /**
   * Export this batch — Figma puts it in the segmented icon group, beside Detach. Supplied
   * by the host rather than built here: `features/data-export` is off-limits to
   * `features/accounting` (FSD sibling rule), and the hosts sit in `app/`. Omit to hide it.
   */
  onExportBatch?: () => void;
  isExportDisabled?: boolean;
  /**
   * When set, "Send to Posting" calls this with a `continueWithDirectPost` callback that
   * runs the standard `/post` mutation. Use for an interstitial dialog (e.g. email).
   */
  onSendToPosting?: (ctx: ArBatchSendToPostingContext) => void;
  /**
   * When set, Resend on a `delivery_failed` batch calls this instead of acting —
   * the host opens a method dialog (transport or a freshly composed email) and
   * owns both mutations. Without it, Resend re-runs the batch's transport, which
   * is all there is to choose anywhere else.
   */
  onResendLines?: (ctx: ArBatchResendLinesContext) => void;
  /** The `/post` mutation succeeded; parent may want to start polling status. */
  onPostStarted?: (batchUuid: string) => void;
  /** The `/recall` mutation succeeded. */
  onRecalled?: (batchUuid: string) => void;
  /** The batch was deleted; parent must navigate / close window / clear selection. */
  onDeleted?: (batchUuid: string) => void;
  /**
   * When set, renders a "View Detach" toolbar action that pops the panel out
   * into a separate window. Omitted in the detached popup (nothing to detach).
   */
  onDetach?: () => void;
}

export function ArBatchLoadsPanel({
  batchUuid,
  batch: providedBatch,
  loadsPageSize = 100,
  tableIdSuffix,
  renderToolbarLeft,
  extraToolbarActions,
  onExportBatch,
  isExportDisabled,
  onSendToPosting,
  onResendLines,
  onPostStarted,
  onRecalled,
  onDeleted,
  onDetach,
}: ArBatchLoadsPanelProps) {
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [paymentDialogLoads, setPaymentDialogLoads] = useState<ArInvoiceRead[]>([]);
  const [markPaidConfirmOpen, setMarkPaidConfirmOpen] = useState(false);
  /** Selection waiting on the remove confirmation; `null` while it is closed. */
  const [removeRequest, setRemoveRequest] = useState<{
    loads: ArInvoiceRead[];
    clear: () => void;
  } | null>(null);
  /** Row whose invoice PDF is on screen; `null` closes the viewer. */
  const [invoicePdfLoad, setInvoicePdfLoad] = useState<ArInvoiceRead | null>(null);
  const resetRowSelectionRef = useRef<(() => void) | null>(null);

  // The batch-scoped `/query-config` was retired with its list endpoint; these
  // rows are invoices now, so the filter metadata is the company-wide invoice
  // config — the same one `ArInvoicesTable` reads, under the same entity key so
  // both share one cached copy.
  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig("ar-invoices", () =>
    accountingArInvoicesInvoicesQueryConfig(),
  );
  const { rules, setRules } = useUrlFilterRules();
  const filters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);

  // If a `batch` prop is supplied, prefer it (no extra request);
  // otherwise fetch the single-batch endpoint.
  const { data: fetchedBatch } = useArBatchQuery(batchUuid, {
    enabled: !providedBatch,
  });
  const batch: ArBatchLike | null = providedBatch ?? fetchedBatch ?? null;

  const {
    data: loadsData,
    isLoading: isLoadsLoading,
    isError: isLoadsError,
    error: loadsError,
    isFetching: isFetchingLoads,
    refetch: refetchLoads,
  } = useArBatchLoadsQuery(
    batchUuid,
    {
      page: 1,
      limit: loadsPageSize,
      sort: "created_at:desc",
      filters,
    },
    { enabled: Boolean(batchUuid) },
  );

  const closeMarkPaidConfirm = useCallback(() => setMarkPaidConfirmOpen(false), []);
  const openMarkPaidConfirm = useCallback(() => setMarkPaidConfirmOpen(true), []);

  const {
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
  } = useArBatchActions({
    batchUuid,
    onPostStarted,
    onRecalled,
    onDeleted,
    onMarkedPaid: closeMarkPaidConfirm,
  });

  const {
    handleResendLoads,
    handleMarkLoadsDelivered,
    handleBulkLoadInvoiceStatus,
    handleBulkRemoveLoads,
    isResendPending,
    isMarkDeliveredPending,
    isRemovePending,
    isBulkBusy,
  } = useArBatchLoadBulkActions(batchUuid);

  /**
   * On a `delivery_failed` batch, Resend asks how before it acts — re-running
   * transport from a bare button is the step users couldn't see, and email is
   * usually the better recovery. Anywhere else (a `posted` batch with a
   * straggler) there is nothing to choose, so it still fires straight away.
   *
   * The undelivered lines are picked here, once, and handed over: the same set
   * drives the email preview and the send, so the figures in the message can't
   * disagree with what goes out.
   */
  const handleResendRequest = useCallback(
    async (loads: ArInvoiceRead[], clear: () => void) => {
      if (batch && batch.status === "delivery_failed" && onResendLines) {
        const loadUuids = loads.filter((load) => !load.is_delivered).map((load) => load.load.uuid);
        if (!loadUuids.length) return;
        onResendLines({
          batchUuid,
          factorUuid: getArBatchFactorUuid(batch),
          loadUuids,
          clearSelection: clear,
        });
        return;
      }
      await handleResendLoads(loads, clear);
    },
    [batch, batchUuid, handleResendLoads, onResendLines],
  );

  /**
   * Detach takes effect on the call — the API has no "are you sure" step and,
   * off a posted batch, the line loses the invoice PDF rendered under this
   * batch's identity. So the confirmation is ours to put in front of it.
   */
  const requestRemoveLoads = useCallback(async (loads: ArInvoiceRead[], clear: () => void) => {
    if (!loads.length) return;
    setRemoveRequest({ loads, clear });
  }, []);

  const confirmRemoveLoads = useCallback(async () => {
    if (!removeRequest) return;
    await handleBulkRemoveLoads(removeRequest.loads, removeRequest.clear);
    setRemoveRequest(null);
  }, [handleBulkRemoveLoads, removeRequest]);

  const { onOpenLoad, invoicePageHref } = useEntityDetailUrlOpeners();

  // Checked invoices go to the accounting system through the sync dialog.
  const accountingSync = useArInvoiceListAccountingSync();
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);

  /** The dialog clears the selection itself after submit — stash the reset for it. */
  const handleAddPartialPayment = useCallback((loads: ArInvoiceRead[], clear: () => void) => {
    setPaymentDialogLoads(loads);
    resetRowSelectionRef.current = clear;
    setPaymentDialogOpen(true);
  }, []);

  // Keyed on the row's load uuid so the viewer's fetch effect doesn't re-run on
  // every parent render — an unstable fetcher would re-render the PDF endlessly.
  const invoicePdfLoadUuid = invoicePdfLoad?.load.uuid ?? null;
  const fetchInvoicePdf = useCallback(
    () =>
      invoicePdfLoadUuid
        ? getArLoadInvoicePdf(invoicePdfLoadUuid)
        : Promise.reject(new Error("No load selected.")),
    [invoicePdfLoadUuid],
  );

  const columnActions = useMemo(() => {
    if (batch?.status === "pending") {
      return {
        onOpenLoad,
        invoiceHref: invoicePageHref,
        onViewInvoicePdf: setInvoicePdfLoad,
      };
    }
    return {
      onOpenLoad,
      invoiceHref: invoicePageHref,
      onViewInvoicePdf: setInvoicePdfLoad,
    };
  }, [batch?.status, onOpenLoad, invoicePageHref]);

  const loadRows = loadsData?.items ?? [];
  // Where each invoice stands in the accounting system — there while a company
  // has one connected, or a row was synced before it was disconnected.
  const showSyncColumn = accountingSync.connected || loadRows.some((row) => row.accounting_sync);
  const columns = useMemo(() => {
    const base = getArBatchLoadsColumns(columnActions);
    return showSyncColumn
      ? withAccountingSyncColumn(base, (row) => row.accounting_sync, {
          after: "load_invoice_status",
        })
      : base;
  }, [columnActions, showSyncColumn]);

  const removeCount = removeRequest?.loads.length ?? 0;

  useEffect(() => {
    setPaymentDialogOpen(false);
    setPaymentDialogLoads([]);
    setMarkPaidConfirmOpen(false);
    setRemoveRequest(null);
  }, [batchUuid]);

  if (isLoadsError) {
    const errorMessage = resolveApiErrorMessage(loadsError, "Failed to load batch loads");
    return (
      <div
        role="alert"
        className="flex shrink-0 flex-col gap-3 rounded-md border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
      >
        <p className="text-destructive">{errorMessage}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refetchLoads()}
          disabled={isFetchingLoads}
        >
          {isFetchingLoads ? "Retrying..." : "Retry"}
        </Button>
      </div>
    );
  }

  return (
    <>
      <ArBatchStatusChangeConfirmDialog
        open={markPaidConfirmOpen}
        onOpenChange={(open) => {
          if (!open && !isMarkPaidPending) {
            setMarkPaidConfirmOpen(false);
          }
        }}
        isPending={isMarkPaidPending}
        onConfirm={handleConfirmMarkPaid}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <DataGridTable
          tableId={`ar-batch-loads-table-${tableIdSuffix ?? batchUuid}`}
          columns={columns}
          data={loadRows}
          getRowId={(row) => row.uuid}
          isLoading={isLoadsLoading}
          enableSelection
          renderBulkActions={(selectedRows, table) => (
            <ArBatchLoadsBulkBar
              selectedRows={selectedRows}
              clearSelection={() => table.resetRowSelection()}
              batchStatus={batch?.status}
              busy={isBulkBusy}
              isResendPending={isResendPending}
              isMarkDeliveredPending={isMarkDeliveredPending}
              onResendLoads={handleResendRequest}
              onMarkLoadsDelivered={handleMarkLoadsDelivered}
              onBulkLoadInvoiceStatus={handleBulkLoadInvoiceStatus}
              onBulkRemoveLoads={requestRemoveLoads}
              onAddPartialPayment={handleAddPartialPayment}
              onSyncLoads={
                accountingSync.offered
                  ? (loads, clear) => setSyncRequest(accountingSync.forInvoices(loads, clear))
                  : undefined
              }
            />
          )}
          renderToolbarLeft={() => (
            <div className="flex items-center gap-2">
              {renderToolbarLeft}
              <QueryFilterButton
                config={queryConfig}
                isLoading={isConfigLoading}
                activeCount={activeFieldCount(rules)}
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                className="size-9 shadow-none"
              />
              <QueryQuickFilters
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                exclude={AR_BATCH_LOADS_QUICK_FILTER_EXCLUDE}
              />
            </div>
          )}
          toolbarVariant="bar"
          compactLayout
          // Figma orders the batch detail toolbar actions → export → settings.
          renderToolbarRight={() => (
            <div className="flex shrink-0 items-center gap-2">
              {batch ? (
                <ArBatchToolbarLabelledActions
                  batch={batch}
                  batchUuid={batchUuid}
                  batchActionBusy={batchActionBusy}
                  isPostPending={isPostPending}
                  isMarkInvoicedPending={isMarkInvoicedPending}
                  isRecallPending={isRecallPending}
                  isMarkPaidPending={isMarkPaidPending}
                  onPostBatch={handlePostBatch}
                  onMarkBatchAsInvoiced={handleMarkBatchAsInvoiced}
                  onRecallBatch={handleRecallBatch}
                  onMarkPaidClick={openMarkPaidConfirm}
                  onSendToPosting={onSendToPosting}
                />
              ) : null}
              {extraToolbarActions}
            </div>
          )}
          renderToolbarEnd={
            <ArBatchToolbarIconActions
              batch={batch}
              batchActionBusy={batchActionBusy}
              isDeleteBatchPending={isDeleteBatchPending}
              onDeleteBatch={handleDeleteBatch}
              onExportBatch={onExportBatch}
              isExportDisabled={isExportDisabled}
              onDetach={onDetach}
            />
          }
          renderBeforeBody={
            <QueryFilterPanel
              config={queryConfig}
              rules={rules}
              onChange={setRules}
              open={filtersOpen}
            />
          }
        />
        <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
        <ArBatchLoadPaymentDialog
          open={paymentDialogOpen}
          onOpenChange={setPaymentDialogOpen}
          batchUuid={batchUuid}
          selectedLoads={paymentDialogLoads}
          onSubmitted={() => {
            resetRowSelectionRef.current?.();
            setPaymentDialogLoads([]);
          }}
        />
        <ConfirmDialog
          open={removeRequest !== null}
          onOpenChange={(open) => {
            if (!open) setRemoveRequest(null);
          }}
          title={`Remove ${removeCount} load${removeCount === 1 ? "" : "s"} from this batch?`}
          description={
            batch?.status === "pending"
              ? "They go back to the available pool, ready to join another batch. The batch total updates; nothing else about it changes."
              : "Their invoices were rendered under this batch, and those PDFs are discarded — the lines reset to pending and go back to the available pool. The batch keeps its status; only its total changes."
          }
          confirmLabel="Remove"
          pendingLabel="Removing…"
          isPending={isRemovePending}
          onConfirm={() => void confirmRemoveLoads()}
        />
        <PdfViewerSheet
          open={invoicePdfLoad !== null}
          onOpenChange={(open) => {
            if (!open) setInvoicePdfLoad(null);
          }}
          title={`Invoice ${invoicePdfLoad?.invoice_number?.trim() || invoicePdfLoad?.load.internal_id?.trim() || ""}`.trim()}
          description={
            invoicePdfLoad?.load.load_number
              ? `Load ${invoicePdfLoad.load.load_number}`
              : "Rendered from the load's current charges."
          }
          downloadFileName={`invoice-${invoicePdfLoad?.invoice_number?.trim() || invoicePdfLoad?.load.load_number?.trim() || invoicePdfLoad?.load.uuid}`}
          fetchPdf={fetchInvoicePdf}
        />
      </div>
    </>
  );
}
