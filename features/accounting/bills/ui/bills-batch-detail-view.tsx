"use client";

import { useCallback, useState } from "react";
import { ArrowLeft, Loader2, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { useBreadcrumbLabel } from "@/shared/hooks";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/shared/ui/components/alert-dialog";
import {
  CompanyBadge,
  NotInSelectionFallback,
  PdfViewerSheet,
  showErrorToast,
  showSuccessToast,
  useShowCompanyColumn,
} from "@/shared/ui";
import { SummaryHeadlineCard } from "@/shared/ui/summary-card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconFile06 } from "@/shared/ui/icons";
import { getErrorMessage, isNotFoundError } from "@/shared/lib/errors";
import { BillsBatchStatus } from "@/shared/api/generated/models";

import { useBillsBatchQuery } from "../hooks/use-bills-batches-query";
import {
  useDeleteBillsBatchMutation,
  useTransitionBillsBatchMutation,
} from "../hooks/use-bills-batch-mutations";
import { billsBatchesApi } from "../api/bills-requests";
import {
  BILLS_BATCH_NEXT_TRANSITIONS,
  BILLS_BATCH_STATUS_CONFIG,
  isBillsBatchEditable,
} from "../model/status-config";
import { formatBillMoney } from "../lib/formatters";
import { StatusBadge } from "./status-badge";
import { StatusActions } from "./status-actions";
import { BillsTable } from "./bills-table";
import { BillCreateDialog } from "./bill-create-dialog";
import { BillsBatchEditDialog } from "./bills-batch-edit-dialog";

export interface BillsBatchDetailViewProps {
  batchUuid: string;
  onBack: () => void;
  onDeleted: () => void;
  onOpenBill: (billUuid: string) => void;
}

/** Full-bleed shell shared by every state of this screen (Figma 918:39006). */
function BatchShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="-mx-4 -mt-4 flex h-[calc(100vh-7.5rem)] min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6 lg:h-[calc(100vh-7rem)]">
      {children}
    </div>
  );
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button
      type="button"
      onClick={onBack}
      aria-label="Back to bill batches"
      className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-surface-secondary"
    >
      <ArrowLeft className="size-6 text-label" aria-hidden />
    </button>
  );
}

/**
 * Batch detail (Figma 918:39006): 54px header (back arrow, reference, status
 * pill; status changer + PDF/edit/delete actions), summary card strip
 * (Bills / Gross / Deductions / Due) and the full-height bills table.
 */
export function BillsBatchDetailView({
  batchUuid,
  onBack,
  onDeleted,
  onOpenBill,
}: BillsBatchDetailViewProps) {
  const { data: batch, isLoading, isError, error } = useBillsBatchQuery(batchUuid);
  const transitionMutation = useTransitionBillsBatchMutation();
  const deleteMutation = useDeleteBillsBatchMutation();
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const fetchBatchPdf = useCallback(() => billsBatchesApi.pdf(batchUuid), [batchUuid]);
  const canUpdate = useCan(PERMISSIONS.BILLS_UPDATE);
  // Whose batch this is earns a place only when the page spans several companies.
  const showCompany = useShowCompanyColumn();

  useBreadcrumbLabel(batchUuid, batch?.reference_number || (batch ? "Draft batch" : undefined));

  if (isLoading) {
    return (
      <BatchShell>
        <div className="flex h-[54px] shrink-0 items-center border-b border-line px-4">
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="flex shrink-0 gap-2 border-b border-line px-4 py-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-[72px] w-[180px] rounded-xl" />
          ))}
        </div>
        <div className="flex-1 px-4 py-3">
          <Skeleton className="h-64 w-full" />
        </div>
      </BatchShell>
    );
  }

  if (isError || !batch) {
    return (
      <BatchShell>
        <div className="flex h-[54px] shrink-0 items-center border-b border-line px-4">
          <BackButton onBack={onBack} />
          <span className="ml-1 text-xl/8 font-medium text-label">Bills</span>
        </div>
        {isNotFoundError(error) ? (
          // A 404 under a selection may be a batch of a company that is not selected.
          <NotInSelectionFallback
            title="Bill batch not found in the selected companies"
            backHref="/accounting/bills"
            className="flex-1"
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
            <p className="text-sm font-medium text-label">Bill batch not found</p>
            <p className="text-sm text-label-secondary">Go back and pick a batch from the list.</p>
          </div>
        )}
      </BatchShell>
    );
  }

  const editable = isBillsBatchEditable(batch.status);
  const statusTargets = BILLS_BATCH_NEXT_TRANSITIONS[batch.status];

  const handleTransition = async (target: BillsBatchStatus) => {
    try {
      await transitionMutation.mutateAsync({ batchUuid, data: { status: target } });
      showSuccessToast("Batch status updated.");
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(batchUuid);
      showSuccessToast("Batch deleted.");
      onDeleted();
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <BatchShell>
      <div className="flex h-[54px] shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <div className="flex min-w-0 items-center gap-2">
          <BackButton onBack={onBack} />
          <h1 className="truncate text-xl/8 font-medium text-label">
            {batch.reference_number ?? "Draft batch"}
          </h1>
          <StatusBadge config={BILLS_BATCH_STATUS_CONFIG[batch.status]} />
          {showCompany ? <CompanyBadge company={batch.company} className="ml-2" /> : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <StatusActions<BillsBatchStatus>
            targets={statusTargets}
            config={BILLS_BATCH_STATUS_CONFIG}
            onTransition={handleTransition}
            isPending={transitionMutation.isPending || !canUpdate}
            isQuiet={(target) => target === BillsBatchStatus.pending}
          />
          <Button
            variant="outline"
            size="icon"
            className="size-9 rounded-[10px] shadow-none"
            onClick={() => setPdfOpen(true)}
            aria-label="View batch PDF"
            title="View PDF"
          >
            <IconFile06 className="size-4" />
          </Button>
          {editable && canUpdate ? (
            <Button
              variant="outline"
              size="icon"
              className="size-9 rounded-[10px] shadow-none"
              onClick={() => setEditOpen(true)}
              aria-label="Edit batch"
            >
              <Pencil className="size-4" />
            </Button>
          ) : null}
          {editable ? (
            <Can permission={PERMISSIONS.BILLS_DELETE}>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-9 rounded-[10px] shadow-none hover:text-destructive"
                    aria-label="Delete batch"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="sm:max-w-sm">
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this batch?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This soft-deletes the draft batch and its child bills.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel disabled={deleteMutation.isPending}>
                      Cancel
                    </AlertDialogCancel>
                    <Button
                      variant="destructive"
                      disabled={deleteMutation.isPending}
                      onClick={handleDelete}
                    >
                      {deleteMutation.isPending ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : null}
                      Delete
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </Can>
          ) : null}
        </div>
      </div>

      {/* Summary card strip — full-width band with its own bottom border. */}
      <div className="flex shrink-0 flex-wrap gap-2 border-b border-line px-4 py-3">
        <SummaryHeadlineCard
          size="md"
          className="w-[180px]"
          label="Bills"
          value={String(batch.bills_count)}
        />
        <SummaryHeadlineCard
          size="md"
          className="w-[180px]"
          label="Gross"
          value={formatBillMoney(batch.total_gross)}
        />
        <SummaryHeadlineCard
          size="md"
          className="w-[180px]"
          label="Deductions"
          value={formatBillMoney(batch.total_deductions)}
        />
        <SummaryHeadlineCard
          size="md"
          className="w-[180px]"
          label="Due"
          value={formatBillMoney(batch.total_due)}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4">
        <BillsTable
          batchUuid={batchUuid}
          onOpenBill={onOpenBill}
          editable={editable}
          onAddBill={() => setCreateOpen(true)}
        />
      </div>

      <BillCreateDialog
        batchUuid={batchUuid}
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={onOpenBill}
      />

      {editOpen ? (
        <BillsBatchEditDialog batch={batch} open={editOpen} onOpenChange={setEditOpen} />
      ) : null}

      <PdfViewerSheet
        open={pdfOpen}
        onOpenChange={setPdfOpen}
        title={`Batch ${batch.reference_number ?? ""}`.trim()}
        fetchPdf={fetchBatchPdf}
        downloadFileName={`bill-batch-${batch.reference_number?.trim() || batchUuid}`}
      />
    </BatchShell>
  );
}
