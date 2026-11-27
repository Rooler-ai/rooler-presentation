"use client";

import * as React from "react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import {
  ArBatchLoadsPanel,
  useArBatchQuery,
  useArBatchSyncSubscriber,
  type ArBatchResendLinesContext,
} from "@/features/accounting/ar";
import {
  ArPostViaEmailPostingProvider,
  ArResendInvoicesDialog,
  ArSendToPostingDialog,
} from "@/widgets/ar-send-to-posting";
import { formatArMoney, formatArBatchStatus } from "@/features/accounting/ar/lib/formatters";

export interface ArBatchLoadsPopupProps {
  batchUuid: string | null;
}

export function ArBatchLoadsPopup({ batchUuid }: ArBatchLoadsPopupProps) {
  return (
    <ArPostViaEmailPostingProvider>
      <ArBatchLoadsPopupInner batchUuid={batchUuid} />
    </ArPostViaEmailPostingProvider>
  );
}

function ArBatchLoadsPopupInner({ batchUuid }: ArBatchLoadsPopupProps) {
  useArBatchSyncSubscriber();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [pendingFactorUuid, setPendingFactorUuid] = React.useState<string | null>(null);
  const [pendingIntegrationConnected, setPendingIntegrationConnected] = React.useState(false);
  /** Failed lines waiting on the resend method dialog; `null` while it is closed. */
  const [resendRequest, setResendRequest] = React.useState<ArBatchResendLinesContext | null>(null);

  const {
    data: batch,
    isLoading: isBatchLoading,
    isError: isBatchError,
    refetch: refetchBatch,
  } = useArBatchQuery(batchUuid, { enabled: Boolean(batchUuid) });

  const handleClosePopup = React.useCallback(() => {
    if (typeof window !== "undefined") {
      window.close();
    }
  }, []);

  if (!batchUuid) {
    return (
      <div className="flex h-full items-center justify-center px-6 text-sm text-muted-foreground">
        Missing <code className="mx-1">batch_uuid</code> in URL.
      </div>
    );
  }

  if (isBatchError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-sm">
        <p className="text-destructive">Failed to load batch.</p>
        <Button variant="outline" size="sm" onClick={() => void refetchBatch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-sm font-semibold">
            {batch?.reference_number ?? (isBatchLoading ? "Loading…" : "Batch loads")}
          </h1>
          {batch ? (
            <Badge variant="outline" className="h-5 px-1.5 text-[10px] uppercase tracking-wide">
              {formatArBatchStatus(batch.status)}
            </Badge>
          ) : null}
        </div>
        {batch ? (
          <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
            <span>{batch.load_count} loads</span>
            <span className="tabular-nums">{formatArMoney(batch.total_amount)}</span>
          </div>
        ) : null}
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-4">
        <ArBatchLoadsPanel
          key={batchUuid}
          batchUuid={batchUuid}
          batch={batch ?? null}
          tableIdSuffix={`popup-${batchUuid}`}
          onSendToPosting={({ factorUuid, integrationConnected }) => {
            setPendingFactorUuid(factorUuid);
            setPendingIntegrationConnected(integrationConnected);
            setDialogOpen(true);
          }}
          onResendLines={setResendRequest}
          onDeleted={handleClosePopup}
        />
      </div>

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
            setPendingFactorUuid(null);
            setPendingIntegrationConnected(false);
          }
        }}
        batchUuid={batchUuid}
        factorUuid={pendingFactorUuid}
        integrationConnected={pendingIntegrationConnected}
        onPostingStarted={() => {
          setDialogOpen(false);
          setPendingFactorUuid(null);
        }}
      />
    </div>
  );
}
