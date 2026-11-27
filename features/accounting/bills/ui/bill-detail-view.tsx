"use client";

import { useCallback, useState } from "react";
import { ArrowLeft, Loader2, LockOpen, Pencil, Trash2 } from "lucide-react";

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
  ConfirmDialog,
  NotesActivityDialog,
  PdfViewerSheet,
  showErrorToast,
  showSuccessToast,
  NotInSelectionFallback,
} from "@/shared/ui";
import { SummaryHeadlineCard } from "@/shared/ui/summary-card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconFile06, IconMessageTextSquare, IconSend01 } from "@/shared/ui/icons";
import { getErrorMessage, getApiErrorMessage, isNotFoundError } from "@/shared/lib/errors";
import { BillStatus } from "@/shared/api/generated/models";
import {
  AccountingSyncBadge,
  AccountingSyncButton,
  AccountingSyncDialog,
  AccountingSyncFailureNotice,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";

import { useBillAccountingSync } from "../hooks/use-bill-accounting-sync";
import { useBillQuery } from "../hooks/use-bills-query";
import { useBillsBatchQuery } from "../hooks/use-bills-batches-query";
import {
  useDeleteBillMutation,
  useTransitionBillMutation,
  useUnlockBillMutation,
} from "../hooks/use-bill-mutations";
import { useBillSubmissionLookupQuery } from "../hooks/use-bill-submissions";
import { billsApi } from "../api/bills-requests";
import { BILL_NEXT_TRANSITIONS, BILL_STATUS_CONFIG, isBillEditable } from "../model/status-config";
import { formatBillMoney, formatBillPercent } from "../lib/formatters";
import { StatusBadge } from "./status-badge";
import { StatusActions } from "./status-actions";
import { BillChildrenTabs } from "./bill-children";
import { BillEditDialog } from "./bill-edit-dialog";
import { SendBillDialog, type SendBillTarget } from "./send-bill-dialog";

export interface BillDetailViewProps {
  billUuid: string;
  batchUuid: string;
  onBack: () => void;
  onDeleted: () => void;
}

/** Full-bleed shell shared by every state of this screen (Figma 918:39577). */
function BillShell({ children }: { children: React.ReactNode }) {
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
      aria-label="Back to batch"
      className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-surface-secondary"
    >
      <ArrowLeft className="size-6 text-label" aria-hidden />
    </button>
  );
}

/**
 * Bill detail (Figma 918:39577): 54px header (back arrow, reference, status
 * pill; status changer, notes popover, PDF/edit/delete actions), Gross /
 * Deductions / Net card strip and the children switcher with the active
 * section table filling the screen.
 *
 * A bill that is, or can be, in the company's accounting system (QuickBooks)
 * also says where it stands there — a second pill beside the status — and
 * carries the Sync button in the action cluster (`useBillAccountingSync`).
 */
export function BillDetailView({ billUuid, batchUuid, onBack, onDeleted }: BillDetailViewProps) {
  const { data: bill, isLoading, isError, error } = useBillQuery(billUuid);
  const { data: batch } = useBillsBatchQuery(batchUuid);
  const transitionMutation = useTransitionBillMutation();
  const deleteMutation = useDeleteBillMutation();
  const unlockMutation = useUnlockBillMutation();
  // Whether this bill has already been sent to its vendor — flips the action
  // button between Send and Resend, same pattern as the AP rail's settlement.
  const { submission: existingSubmission } = useBillSubmissionLookupQuery({
    billUuid,
    vendorUuid: bill?.vendor?.uuid ?? "",
  });
  const [pdfOpen, setPdfOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [sendTarget, setSendTarget] = useState<SendBillTarget | null>(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const fetchBillPdf = useCallback(() => billsApi.pdf(billUuid), [billUuid]);
  const canUpdate = useCan(PERMISSIONS.BILLS_UPDATE);
  const accountingSync = useBillAccountingSync(billUuid, bill);
  // The Sync button opens the dialog: the platform is picked there, and the
  // sync then runs as a background task (the card in the bottom corner).
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);

  // Breadcrumb labels for the dynamic uuid segments (batch + bill).
  useBreadcrumbLabel(batchUuid, batch?.reference_number || (batch ? "Draft batch" : undefined));
  useBreadcrumbLabel(billUuid, bill?.reference_number || (bill ? "Draft bill" : undefined));

  if (isLoading) {
    return (
      <BillShell>
        <div className="flex h-[54px] shrink-0 items-center border-b border-line px-4">
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="flex shrink-0 gap-2 border-b border-line px-4 py-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-[72px] w-[180px] rounded-xl" />
          ))}
        </div>
        <div className="flex-1 px-4 py-3">
          <Skeleton className="h-64 w-full" />
        </div>
      </BillShell>
    );
  }

  if (isError || !bill) {
    return (
      <BillShell>
        <div className="flex h-[54px] shrink-0 items-center border-b border-line px-4">
          <BackButton onBack={onBack} />
          <span className="ml-1 text-xl/8 font-medium text-label">
            {batch?.reference_number ?? "Batch"}
          </span>
        </div>
        {isNotFoundError(error) ? (
          // Under a company selection a 404 may be a bill of a company that is not
          // selected; the key carries the scope, so widening refetches on its own.
          <NotInSelectionFallback
            title="Bill not found in the selected companies"
            backHref={`/accounting/bills/${batchUuid}`}
            className="flex-1"
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
            <p className="text-sm font-medium text-label">Bill not found</p>
            <p className="text-sm text-label-secondary">Go back and pick a bill from the batch.</p>
          </div>
        )}
      </BillShell>
    );
  }

  // A lock freezes the bill even while its status alone would allow edits —
  // both gates have to be clear, same as the driver-payroll-line rail.
  const editable = isBillEditable(bill.status) && !bill.is_locked && canUpdate;
  const statusTargets = BILL_NEXT_TRANSITIONS[bill.status];

  const handleTransition = async (target: BillStatus) => {
    try {
      await transitionMutation.mutateAsync({ billUuid, batchUuid, data: { status: target } });
      showSuccessToast("Bill status updated.");
      // In automatic mode the bill now goes to the books (or leaves them) by itself.
      if (accountingSync.offered) accountingSync.followUp();
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const handleUnlock = async () => {
    try {
      await unlockMutation.mutateAsync({ billUuid, batchUuid });
      showSuccessToast("Bill unlocked.");
      setUnlockOpen(false);
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Could not unlock the bill."));
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync({ billUuid, batchUuid });
      showSuccessToast("Bill deleted.");
      onDeleted();
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  return (
    <BillShell>
      <div className="flex h-[54px] shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <div className="flex min-w-0 items-center gap-2">
          <BackButton onBack={onBack} />
          <h1 className="truncate text-xl/8 font-medium text-label">
            {bill.reference_number ?? "Draft bill"}
          </h1>
          {/* Who this bill is payable to — a batch spans several vendors now,
              so the bill itself is the only place that still says which one. */}
          {bill.vendor ? (
            <span className="truncate text-sm text-label-secondary">{bill.vendor.name}</span>
          ) : null}
          {bill.vendor?.owner_contract ? (
            <span className="inline-flex h-[30px] shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-2 text-sm whitespace-nowrap">
              <span className="font-medium text-label-secondary">Share:</span>
              <span className="font-semibold text-label">
                {formatBillPercent(bill.vendor.owner_contract.share_percentage)}
              </span>
            </span>
          ) : null}
          <StatusBadge size="lg" config={BILL_STATUS_CONFIG[bill.status]} />
          <AccountingSyncBadge sync={bill.accounting_sync} className="h-[30px] px-2" />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* The owner can only read the bill once its batch is posted, so
              sending it earlier would notify them of something they can't yet
              open — offer Send/Resend from `posted` on. */}
          {canUpdate && bill.vendor && bill.status !== BillStatus.pending ? (
            <Button
              variant="outline"
              className="h-9 rounded-[10px] px-3 shadow-none"
              onClick={() =>
                setSendTarget({
                  billUuid,
                  vendorUuid: bill.vendor!.uuid,
                  vendorName: bill.vendor!.name,
                })
              }
            >
              <IconSend01 className="mr-1.5 size-4" />
              {existingSubmission ? "Resend" : "Send for approval"}
            </Button>
          ) : null}

          {canUpdate ? (
            <StatusActions<BillStatus>
              targets={statusTargets}
              config={BILL_STATUS_CONFIG}
              onTransition={handleTransition}
              isPending={transitionMutation.isPending}
              isQuiet={(target) => target === BillStatus.pending}
            />
          ) : null}

          {/* Unlock is the only lock action offered — same as the
              driver-payroll-line rail, which never exposes a manual "Lock"
              either. Shown only when the bill actually is locked. */}
          {canUpdate && bill.is_locked ? (
            <Button
              variant="outline"
              size="icon"
              className="size-9 rounded-[10px] shadow-none"
              onClick={() => setUnlockOpen(true)}
              aria-label="Unlock bill"
              title="Unlock bill"
            >
              <LockOpen className="size-4" />
            </Button>
          ) : null}

          <NotesActivityDialog
            ownerUuid={billUuid}
            ownerType="bills"
            trigger={
              <Button variant="outline" className="h-9 rounded-[10px] px-3 shadow-none">
                <IconMessageTextSquare className="mr-1.5 size-4" />
                Notes
              </Button>
            }
          />

          {canUpdate && accountingSync.offered ? (
            <AccountingSyncButton
              // The sync reads the bill's status: not while that status is being changed.
              disabled={transitionMutation.isPending}
              onSync={() => setSyncRequest(accountingSync.dialogRequest())}
            />
          ) : null}

          <Button
            variant="outline"
            size="icon"
            className="size-9 rounded-[10px] shadow-none"
            onClick={() => setPdfOpen(true)}
            aria-label="View bill PDF"
            title="View PDF"
          >
            <IconFile06 className="size-4" />
          </Button>
          {editable ? (
            <Button
              variant="outline"
              size="icon"
              className="size-9 rounded-[10px] shadow-none"
              onClick={() => setEditOpen(true)}
              aria-label="Edit bill"
            >
              <Pencil className="size-4" />
            </Button>
          ) : null}
          {isBillEditable(bill.status) && !bill.is_locked ? (
            <Can permission={PERMISSIONS.BILLS_DELETE}>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-9 rounded-[10px] shadow-none hover:text-destructive"
                    aria-label="Delete bill"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="sm:max-w-sm">
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this bill?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This soft-deletes the draft bill and its line items, deductions and links.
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

      {/* Why the last sync to the accounting system failed — only then. */}
      <AccountingSyncFailureNotice
        sync={bill.accounting_sync}
        className="shrink-0 border-b border-line px-4 py-2"
      />

      {/* Summary card strip — full-width band with its own bottom border. */}
      <div className="flex shrink-0 flex-wrap gap-2 border-b border-line px-4 py-3">
        <SummaryHeadlineCard
          size="md"
          className="w-[180px]"
          label="Gross"
          value={formatBillMoney(bill.total_gross)}
        />
        <SummaryHeadlineCard
          size="md"
          className="w-[180px]"
          label="Deductions"
          value={formatBillMoney(bill.total_deductions)}
        />
        <SummaryHeadlineCard
          size="md"
          className="w-[180px]"
          label="Net"
          value={formatBillMoney(bill.total_net)}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 pb-4">
        <BillChildrenTabs
          billUuid={billUuid}
          batchUuid={batchUuid}
          editable={editable}
          counts={{
            lineItems: bill.line_items?.length ?? 0,
            deductions: bill.deductions?.length ?? 0,
            statementLinks: bill.statement_links?.length ?? 0,
            balanceLinks: bill.balance_links?.length ?? 0,
          }}
        />
      </div>

      {editOpen ? (
        <BillEditDialog
          bill={bill}
          batchUuid={batchUuid}
          open={editOpen}
          onOpenChange={setEditOpen}
        />
      ) : null}

      <SendBillDialog target={sendTarget} onOpenChange={() => setSendTarget(null)} />

      <PdfViewerSheet
        open={pdfOpen}
        onOpenChange={setPdfOpen}
        title={`Bill ${bill.reference_number ?? ""}`.trim()}
        description={bill.vendor?.name}
        fetchPdf={fetchBillPdf}
        downloadFileName={`bill-${bill.reference_number?.trim() || billUuid}`}
      />

      <ConfirmDialog
        open={unlockOpen}
        onOpenChange={setUnlockOpen}
        title="Unlock this bill?"
        description="Lifts a freeze if one exists, so this bill's lines can be edited again. Nothing changes if it isn't locked — status and figures stay exactly as they are."
        confirmLabel="Unlock"
        pendingLabel="Unlocking…"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={unlockMutation.isPending}
        onConfirm={handleUnlock}
      />

      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </BillShell>
  );
}
