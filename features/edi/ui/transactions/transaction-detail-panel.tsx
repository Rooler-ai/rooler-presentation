"use client";

import { memo } from "react";
import { AlertCircle, RefreshCw, RotateCw } from "lucide-react";

import type { EdiTransactionDetailRead } from "@/shared/api/generated/models";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { ScopedLink, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import { formatDateTime } from "@/shared/lib/format";

import {
  useRefreshEdiTransactionMutation,
  useRetryEdiTransactionMutation,
} from "../../hooks/use-edi-transaction-mutations";
import { RETRYABLE_PROCESSING_STATUSES, TRANSACTION_TYPE_LABELS } from "../../model/status-labels";
import { StatusTrackBadges } from "./status-track-badges";

const dash = (value: string | null | undefined): string =>
  value && value.trim() !== "" ? value : "—";

export interface TransactionDetailPanelProps {
  data: EdiTransactionDetailRead;
}

/** Includes the raw payload — the thing you read when a partner disputes. */
export function TransactionDetailPanel({ data }: TransactionDetailPanelProps) {
  const refreshMutation = useRefreshEdiTransactionMutation();
  const retryMutation = useRetryEdiTransactionMutation();
  const canRetry = RETRYABLE_PROCESSING_STATUSES.includes(data.processing_status);

  const handleRefresh = async () => {
    try {
      await refreshMutation.mutateAsync(data.uuid);
      showSuccessToast("Statuses refreshed");
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleRetry = async () => {
    try {
      await retryMutation.mutateAsync(data.uuid);
      showSuccessToast("Retry queued");
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <div className="flex flex-col gap-6 p-1">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="truncate text-2xl font-bold tracking-tight">
          {TRANSACTION_TYPE_LABELS[data.transaction_type]}
        </h1>
        <span className="text-sm capitalize text-label-tertiary">{data.direction}</span>
      </div>

      <StatusTrackBadges
        validationStatus={data.validation_status}
        deliveryStatus={data.delivery_status}
        acknowledgmentStatus={data.acknowledgment_status}
        processingStatus={data.processing_status}
      />

      {data.processing_error ? (
        <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-sm text-rose-800 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{data.processing_error}</span>
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        <Can permission={PERMISSIONS.EDI_TRANSACTION_READ}>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleRefresh()}
            disabled={refreshMutation.isPending}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh statuses
          </Button>
        </Can>
        {canRetry ? (
          <Can permission={PERMISSIONS.EDI_TRANSACTION_CREATE}>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void handleRetry()}
              disabled={retryMutation.isPending}
              className="gap-1.5"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </Can>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-4 rounded-lg border border-line p-4 text-sm">
        <div>
          <p className="text-label-tertiary">Shipment</p>
          <p className="font-mono font-medium text-label">{dash(data.business_number)}</p>
        </div>
        <div>
          <p className="text-label-tertiary">Partner</p>
          <p className="font-medium text-label">{dash(data.partner?.partner_organization_name)}</p>
        </div>
        <div>
          <p className="text-label-tertiary">Load</p>
          {data.load ? (
            <ScopedLink
              href={`/edi/loads/${data.load.uuid}`}
              className="font-medium text-primary hover:underline"
            >
              {data.load.load_number ?? data.load.internal_id ?? data.load.uuid}
            </ScopedLink>
          ) : (
            <p className="text-label-tertiary">—</p>
          )}
        </div>
        <div>
          <p className="text-label-tertiary">Stream</p>
          <p className="font-medium capitalize text-label">{data.stream}</p>
        </div>
        <div>
          <p className="text-label-tertiary">Attempts</p>
          <p className="font-medium text-label">{data.attempt_count}</p>
        </div>
        <div>
          <p className="text-label-tertiary">Statuses synced</p>
          <p className="font-medium text-label">
            {data.statuses_synced_at ? formatDateTime(data.statuses_synced_at) : "—"}
          </p>
        </div>
        <div>
          <p className="text-label-tertiary">Sender ISA</p>
          <p className="font-mono text-xs text-label">{dash(data.sender_isa_id)}</p>
        </div>
        <div>
          <p className="text-label-tertiary">Receiver ISA</p>
          <p className="font-mono text-xs text-label">{dash(data.receiver_isa_id)}</p>
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-label">Payload</p>
        <pre className="max-h-72 overflow-auto rounded-lg border border-line bg-surface-secondary p-3 text-xs text-label-secondary">
          {JSON.stringify(data.payload ?? {}, null, 2)}
        </pre>
      </div>

      {data.response_payload ? (
        <div>
          <p className="mb-2 text-sm font-medium text-label">Response payload</p>
          <pre className="max-h-72 overflow-auto rounded-lg border border-line bg-surface-secondary p-3 text-xs text-label-secondary">
            {JSON.stringify(data.response_payload, null, 2)}
          </pre>
        </div>
      ) : null}

      {data.acknowledgment_errors?.length ? (
        <div>
          <p className="mb-2 text-sm font-medium text-label">Acknowledgment errors</p>
          <pre className="max-h-52 overflow-auto rounded-lg border border-rose-500/30 bg-rose-500/5 p-3 text-xs text-rose-800 dark:text-rose-300">
            {JSON.stringify(data.acknowledgment_errors, null, 2)}
          </pre>
        </div>
      ) : null}
    </div>
  );
}

export default memo(TransactionDetailPanel);
