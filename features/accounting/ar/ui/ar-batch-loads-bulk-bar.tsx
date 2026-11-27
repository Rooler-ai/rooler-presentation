"use client";

import { CheckCircle, CreditCard, Loader2, PackageCheck, RefreshCw, Trash2 } from "lucide-react";

import { AccountingSyncBulkButton } from "@/entities/accounting-sync";
import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import type { ArInvoiceRead, ArBatchStatus } from "@/shared/api/generated/models";

import {
  canRecoverDelivery,
  canRegisterPayment,
  canRemoveLoads,
} from "../lib/ar-batch-permissions";
import type { ArBatchLoadEditableInvoiceStatus } from "../model/load-invoice-status-config";

export interface ArBatchLoadsBulkBarProps {
  selectedRows: ArInvoiceRead[];
  clearSelection: () => void;
  batchStatus: ArBatchStatus | undefined;
  /** Any bulk mutation in flight — disables every button in the bar. */
  busy: boolean;
  isResendPending: boolean;
  isMarkDeliveredPending: boolean;
  onResendLoads: (loads: ArInvoiceRead[], clear: () => void) => Promise<void>;
  onMarkLoadsDelivered: (loads: ArInvoiceRead[], clear: () => void) => Promise<void>;
  onBulkLoadInvoiceStatus: (
    status: ArBatchLoadEditableInvoiceStatus,
    loads: ArInvoiceRead[],
    clear: () => void,
  ) => void;
  onBulkRemoveLoads: (loads: ArInvoiceRead[], clear: () => void) => Promise<void>;
  /** Opens the partial-payment dialog for the selection; `clear` runs after submit. */
  onAddPartialPayment: (loads: ArInvoiceRead[], clear: () => void) => void;
  /**
   * "Sync" for the selection — opens the accounting sync dialog; `clear` runs
   * once the sync has ended. Absent where the list is not offered it
   * (`useArInvoiceListAccountingSync`).
   */
  onSyncLoads?: (loads: ArInvoiceRead[], clear: () => void) => void;
}

/** Selection bar over the batch's load rows — rendered via `DataGridTable`'s `renderBulkActions`. */
export function ArBatchLoadsBulkBar({
  selectedRows,
  clearSelection,
  batchStatus,
  busy,
  isResendPending,
  isMarkDeliveredPending,
  onResendLoads,
  onMarkLoadsDelivered,
  onBulkLoadInvoiceStatus,
  onBulkRemoveLoads,
  onAddPartialPayment,
  onSyncLoads,
}: ArBatchLoadsBulkBarProps) {
  // Every bulk action mutates the batch's lines — one RBAC switch for the bar.
  const canUpdate = useCan(PERMISSIONS.AR_BATCH_UPDATE);
  const disabled = busy || !canUpdate;
  // Status gates live in `lib/ar-batch-permissions` (pure, unit-tested):
  // payments need the packet to be with the factor; detach is pending-only;
  // delivery recovery only applies once transport has actually run.
  const undeliveredCount = selectedRows.filter((load) => !load.is_delivered).length;
  const canActOnUndelivered = canRecoverDelivery(batchStatus) && undeliveredCount > 0;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canActOnUndelivered ? (
        <>
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            title="Have the system deliver these invoices again"
            disabled={disabled}
            onClick={() => void onResendLoads(selectedRows, clearSelection)}
          >
            {isResendPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden />
            )}
            Resend ({undeliveredCount})
          </Button>
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            title="You already handled these invoices — record them as delivered without sending"
            disabled={disabled}
            onClick={() => void onMarkLoadsDelivered(selectedRows, clearSelection)}
          >
            {isMarkDeliveredPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <PackageCheck className="h-4 w-4" aria-hidden />
            )}
            Mark delivered ({undeliveredCount})
          </Button>
        </>
      ) : null}
      {canRegisterPayment(batchStatus) ? (
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          disabled={disabled}
          onClick={() => onAddPartialPayment(selectedRows, clearSelection)}
        >
          <CreditCard className="h-4 w-4" aria-hidden />
          Add Partial Payment
        </Button>
      ) : null}
      {canRegisterPayment(batchStatus) ? (
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          disabled={disabled}
          onClick={() => onBulkLoadInvoiceStatus("paid", selectedRows, clearSelection)}
        >
          <CheckCircle className="h-4 w-4" aria-hidden />
          Mark as paid
        </Button>
      ) : null}
      {canRemoveLoads(batchStatus) ? (
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          disabled={disabled}
          onClick={() => void onBulkRemoveLoads(selectedRows, clearSelection)}
        >
          <Trash2 className="h-4 w-4" aria-hidden />
          Remove
        </Button>
      ) : null}
      {onSyncLoads ? (
        <AccountingSyncBulkButton
          disabled={disabled}
          onSync={() => onSyncLoads(selectedRows, clearSelection)}
        />
      ) : null}
    </div>
  );
}
