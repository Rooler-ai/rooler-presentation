"use client";

import * as React from "react";

import {
  ArBatchesTable,
  type ArBatchesTableProps,
  type ArBatchResendLinesContext,
} from "@/features/accounting/ar";

import { ArPostViaEmailPostingProvider } from "../lib/ar-post-via-email-posting-context";
import { ArResendInvoicesDialog } from "./ar-resend-invoices-dialog";
import { ArSendToPostingDialog } from "./ar-send-to-posting-dialog";

/**
 * AR batches table + Send to Posting: Email (`/post-via-email`) or Integration (`/post`).
 * Posting SSE runs via global `ARBatchTaskSync` + `useTaskStore` (see `background-tasks.md`).
 */
export function ArReceivableBatchesScreen(props: ArBatchesTableProps) {
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [pendingBatchUuid, setPendingBatchUuid] = React.useState<string | null>(null);
  const [pendingIntegrationConnected, setPendingIntegrationConnected] = React.useState(false);
  const [pendingFactorUuid, setPendingFactorUuid] = React.useState<string | null>(null);
  const [pendingCompanyUuid, setPendingCompanyUuid] = React.useState<string | null>(null);
  const [awaitPostingBatchUuid, setAwaitPostingBatchUuid] = React.useState<string | null>(null);
  /** Failed lines waiting on the resend method dialog; `null` while it is closed. */
  const [resendRequest, setResendRequest] = React.useState<ArBatchResendLinesContext | null>(null);

  const handlePostingStarted = React.useCallback((batchUuid: string) => {
    setAwaitPostingBatchUuid(batchUuid);
    setDialogOpen(false);
    setPendingBatchUuid(null);
    setPendingFactorUuid(null);
    setPendingCompanyUuid(null);
  }, []);

  return (
    <ArPostViaEmailPostingProvider>
      <ArBatchesTable
        {...props}
        externalAwaitPostingPendingUuid={awaitPostingBatchUuid}
        onExternalAwaitPostingPendingConsumed={() => setAwaitPostingBatchUuid(null)}
        onSendToPosting={({ batchUuid, companyUuid, factorUuid, integrationConnected }) => {
          setPendingBatchUuid(batchUuid);
          setPendingCompanyUuid(companyUuid);
          setPendingFactorUuid(factorUuid);
          setPendingIntegrationConnected(integrationConnected);
          setDialogOpen(true);
        }}
        onResendLines={setResendRequest}
      />
      <ArResendInvoicesDialog
        open={resendRequest !== null}
        onOpenChange={(open) => {
          if (!open) setResendRequest(null);
        }}
        batchUuid={resendRequest?.batchUuid ?? null}
        factorUuid={resendRequest?.factorUuid ?? null}
        loadUuids={resendRequest?.loadUuids ?? []}
        onResendStarted={() => {
          resendRequest?.clearSelection();
          setResendRequest(null);
        }}
      />
      <ArSendToPostingDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setPendingBatchUuid(null);
            setPendingIntegrationConnected(false);
            setPendingFactorUuid(null);
            setPendingCompanyUuid(null);
          }
        }}
        batchUuid={pendingBatchUuid}
        companyUuid={pendingCompanyUuid}
        factorUuid={pendingFactorUuid}
        integrationConnected={pendingIntegrationConnected}
        onPostingStarted={handlePostingStarted}
      />
    </ArPostViaEmailPostingProvider>
  );
}
