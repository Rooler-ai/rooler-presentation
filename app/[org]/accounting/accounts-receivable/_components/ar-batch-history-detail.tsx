"use client";

import {
  AR_BATCH_EXPORT_COLUMNS,
  ArBatchLoadsPanel,
  ArBatchNoteButton,
  ArBatchStatusBadge,
  formatArDate,
  formatArMoney,
  getLatestArBatchNote,
  useArBatchQuery,
} from "@/features/accounting/ar";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { CompanyBadge, useShowCompanyColumn } from "@/shared/ui";
import { TableExportIconButton } from "@/shared/ui/table-toolbar";
import { Skeleton } from "@/shared/ui/components/skeleton";

export interface ArBatchHistoryDetailProps {
  batchUuid: string;
  /** Back to the Batch history list. */
  onBack: () => void;
}

function SummaryField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 max-w-56 flex-col gap-0.5 border-r border-line px-4 py-3 last:border-r-0">
      <p className="text-sm/5 text-label-tertiary">{label}</p>
      <div className="truncate text-sm/[22px] font-semibold text-label">{children}</div>
    </div>
  );
}

/**
 * Batch history → one batch: the header fields the batch list already carries, plus the
 * batch's own loads (the same panel the For Review tab uses).
 */
export function ArBatchHistoryDetail({ batchUuid, onBack }: ArBatchHistoryDetailProps) {
  const { data: batch, isLoading } = useArBatchQuery(batchUuid);

  // The batch names its factor itself — no factors-list lookup (that list
  // would also re-resolve `default_for_companies` for nothing).
  const factorName = batch?.company_factor?.name?.trim() || undefined;
  // The batch's company earns a field only when the page spans several.
  const showCompany = useShowCompanyColumn();

  const latestNote = getLatestArBatchNote(batch?.notes);
  const latestNoteContent = latestNote?.content?.trim();

  /**
   * Export sits beside Recall and Add note in Figma because it is the same kind of thing:
   * a batch-level action. So it exports this one batch off the `ar_batches` table
   * (`row_uuids: [uuid]`) — the same registry entry the Batch history list exports from —
   * rather than the load rows below it.
   */
  const { onExport, isExportDisabled } = useTableExport(
    EXPORT_TABLE_KEYS.ar_batches,
    AR_BATCH_EXPORT_COLUMNS,
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      {isLoading || !batch ? (
        <div className="shrink-0 py-3">
          <Skeleton className="h-[69px] w-full rounded-xl" />
        </div>
      ) : (
        // The fields in Figma's order (plus Company under several companies), on a `bg-surface-secondary` card. `w-max` + the
        // parent's scroll keeps every cell readable instead of crushing them — the bar is
        // reference data, not a layout. The 12px band above/below is Figma's, and the card
        // needs it: without it the card would butt straight into the tab underline.
        <div className="shrink-0 overflow-x-auto py-3">
          <div className="grid w-max auto-cols-max grid-flow-col overflow-hidden rounded-xl border border-line bg-surface-secondary">
            <SummaryField label="Batch ID">
              {batch.reference_number ?? "Untitled batch"}
            </SummaryField>
            {showCompany ? (
              <SummaryField label="Company">
                <CompanyBadge company={batch.company} />
              </SummaryField>
            ) : null}
            <SummaryField label="Total amount">{formatArMoney(batch.total_amount)}</SummaryField>
            <SummaryField label="Post status">
              <ArBatchStatusBadge status={batch.status} />
            </SummaryField>
            <SummaryField label="Invoices">{batch.load_count}</SummaryField>
            <SummaryField label="Created by">{batch.created_by?.full_name ?? "—"}</SummaryField>
            <SummaryField label="Created date">{formatArDate(batch.created_at)}</SummaryField>
            <SummaryField label="Remit payment">{factorName ?? "—"}</SummaryField>
            <SummaryField label="Notes">{latestNoteContent || "—"}</SummaryField>
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ArBatchLoadsPanel
          key={batchUuid}
          batchUuid={batchUuid}
          batch={batch}
          tableIdSuffix="batch-history"
          extraToolbarActions={
            batch ? (
              <>
                <ArBatchNoteButton
                  batchUuid={batchUuid}
                  label={latestNoteContent ? "Edit note" : "Add note"}
                  note={latestNoteContent ? latestNote : null}
                />
                <TableExportIconButton
                  label="Export"
                  disabled={isExportDisabled}
                  className="h-9 rounded-[10px] shadow-none"
                  onClick={() => onExport([batchUuid])}
                />
              </>
            ) : null
          }
          onDeleted={onBack}
        />
      </div>
    </div>
  );
}
