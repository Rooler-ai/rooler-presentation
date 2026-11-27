"use client";

import { useCallback, useState } from "react";
import { ArrowLeft, CalendarDays, Send } from "lucide-react";

import { IconArrowNarrowLeft, IconFile06, IconMessageTextSquare } from "@/shared/ui/icons";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { LockedBadge, PdfViewerSheet, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useBreadcrumbLabel } from "@/shared/hooks";
import {
  DriverPayrollLineStatus,
  PayrollRunStatus,
  type DriverPayrollLineStatus as SettlementStatus,
} from "@/shared/api/generated/models";
import {
  AccountingSyncBadge,
  AccountingSyncButton,
  AccountingSyncDialog,
  AccountingSyncFailureNotice,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";

import {
  useDriverPayrollLineQuery,
  useDriverPayrollLineTotalsQuery,
} from "../hooks/use-driver-payroll-lines-query";
import { useSubmissionLookupQuery } from "../hooks/use-submissions-query";
import { usePayrollRunQuery } from "../hooks/use-payroll-runs-query";
import {
  useDeleteDriverPayrollLineMutation,
  useLockDriverPayrollLineMutation,
  useRecallDriverPayrollLineMutation,
  useTransitionDriverPayrollLineMutation,
  useUnlockDriverPayrollLineMutation,
} from "../hooks/use-driver-payroll-line-mutations";
import { useSettlementAccountingSync } from "../hooks/use-settlement-accounting-sync";
import { apDriverPayrollLinesApi } from "../api/ap-driver-payroll-lines";
import { DRIVER_PAYROLL_LINE_STATUS_CONFIG } from "../model/status-config";
import { formatApPeriod, formatContractRate } from "../lib/formatters";
import { SettlementSummaryCards } from "./settlement-summary-cards";
import { SettlementLineItems } from "./settlement-line-items";
import { SettlementStatusBadge } from "./settlement-status-badge";
import { SettlementStatusActions } from "./settlement-status-actions";
import { SettlementMoreMenu } from "./settlement-more-menu";
import { SendSettlementDialog, type SendSettlementTarget } from "./send-settlement-dialog";
import { SettlementNotesDialog } from "./settlement-notes-dialog";

export interface SettlementDetailViewProps {
  dplUuid: string;
  runUuid: string;
  /** Generic back navigation (top + error back buttons). Defaults to the run. */
  onBack: () => void;
  /** Label for the back button. Defaults to "Back to run". */
  backLabel?: string;
  /** The "Payroll run {number}" inline link — always opens the run. Defaults to onBack. */
  onOpenRun?: () => void;
  /** Navigate back after delete. */
  onDeleted: () => void;
}

export function SettlementDetailView({
  dplUuid,
  runUuid,
  onBack,
  backLabel = "Back to run",
  onDeleted,
}: SettlementDetailViewProps) {
  const { data: line, isLoading, isError } = useDriverPayrollLineQuery(dplUuid);
  const { data: totals } = useDriverPayrollLineTotalsQuery(dplUuid);
  // Child lines are editable only while the parent run is a draft — the backend
  // locks line edits once the run is reviewed (e.g. load detach is "from draft
  // run", accessory ops require "parent run must be draft").
  const { data: run } = usePayrollRunQuery(runUuid);
  // Whether this settlement has already been sent to its driver — flips the
  // action button between Send and Resend. Deduped with the "Submissions" tab
  // and the send dialog (shared lookup query key).
  const { submission: existingSubmission } = useSubmissionLookupQuery({
    dplUuid,
    driverUuid: line?.driver.uuid ?? "",
  });

  // Breadcrumbs: show the run number (PR-…) and settlement number (ST-…) instead
  // of the uuid segments.
  useBreadcrumbLabel(runUuid, run?.settlement_number || (run ? "Draft run" : undefined));
  useBreadcrumbLabel(dplUuid, line?.statement_number || (line ? "Draft settlement" : undefined));

  const transitionMutation = useTransitionDriverPayrollLineMutation();
  const recallMutation = useRecallDriverPayrollLineMutation();
  const lockMutation = useLockDriverPayrollLineMutation();
  const unlockMutation = useUnlockDriverPayrollLineMutation();
  const deleteMutation = useDeleteDriverPayrollLineMutation();
  const canManagePayroll = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  // The settlement's place in the accounting system (QuickBooks): a pill beside
  // the status, and the Sync button in the action cluster.
  const accountingSync = useSettlementAccountingSync(dplUuid, line);
  // The Sync button opens the dialog: the platform is picked there, and the
  // sync then runs as a background task (the card in the bottom corner).
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [sendTarget, setSendTarget] = useState<SendSettlementTarget | null>(null);
  const [notesOpen, setNotesOpen] = useState(false);
  const fetchSettlementPdf = useCallback(() => apDriverPayrollLinesApi.pdf(dplUuid), [dplUuid]);

  const handleTransition = (status: SettlementStatus) => {
    transitionMutation.mutate(
      { dplUuid, data: { status } },
      {
        onSuccess: () => {
          showSuccessToast(
            `Settlement ${DRIVER_PAYROLL_LINE_STATUS_CONFIG[status].label.toLowerCase()}.`,
          );
          // In automatic mode the settlement now goes to the books by itself.
          if (accountingSync.offered) accountingSync.followUp();
        },
        // A frozen settlement refuses this with a 409 naming what is holding it
        // and how to clear it — show the server's sentence, not our guess.
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Status change was rejected.")),
      },
    );
  };

  const handleRecall = () => {
    recallMutation.mutate(dplUuid, {
      onSuccess: () => {
        showSuccessToast("Settlement recalled to unsettled.");
        // …and a recalled one is taken back out of them.
        if (accountingSync.offered) accountingSync.followUp();
      },
      onError: (error) =>
        showErrorToast(getApiErrorMessage(error, "Could not recall the settlement.")),
    });
  };

  const handleLock = () => {
    lockMutation.mutate(
      { dplUuid, data: {} },
      {
        onSuccess: () => showSuccessToast("Settlement locked."),
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Could not lock the settlement.")),
      },
    );
  };

  const handleUnlock = () => {
    unlockMutation.mutate(dplUuid, {
      onSuccess: () => showSuccessToast("Settlement unlocked."),
      onError: (error) =>
        showErrorToast(getApiErrorMessage(error, "Could not unlock the settlement.")),
    });
  };

  const handleDelete = () => {
    deleteMutation.mutate(
      { dplUuid, runUuid },
      {
        onSuccess: () => {
          showSuccessToast("Settlement deleted.");
          onDeleted();
        },
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Could not delete the settlement.")),
      },
    );
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }

  if (isError || !line) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-8">
        <p className="text-sm text-muted-foreground">This settlement could not be loaded.</p>
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> {backLabel}
        </Button>
      </div>
    );
  }

  const busy = transitionMutation.isPending || recallMutation.isPending;

  /**
   * A frozen settlement refuses every write beneath it — its own status change,
   * its charge / pay / accessory lines, and the loads, trips and stops it
   * snapshotted. Settling sets this; it can also be set by hand. `is_locked` is
   * optional in the schema, so test it explicitly rather than negating it.
   */
  const isLocked = line.is_locked === true;

  // Contract rate pill next to the name: a percentage contract shows its percent
  // (from `rate_value`); a cpm contract shows the loaded $/mi (from `cpm_rates` —
  // `rate_value` is empty for cpm). Falls back to `rate_value` if cpm_rates is absent.
  const contract = line.contract;
  const cpmRate = contract.cpm_rates?.loaded ?? contract.rate_value;
  const cpmText = cpmRate == null || cpmRate === "" ? null : String(cpmRate);
  const ratePill =
    contract.rate_type === "percentage"
      ? contract.rate_value
        ? { label: "Percent:", value: formatContractRate("percentage", contract.rate_value) }
        : null
      : cpmText
        ? { label: "Rate:", value: formatContractRate("cpm", cpmText) }
        : null;

  return (
    // Full-bleed detail frame (Figma 736:15305): cancel the tenant shell's padding,
    // re-inset 16px, and divide the header / summary / body with full-width borders.
    <div className="-mx-4 -mt-4 flex min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6">
      {/* Header bar — back, driver, contract rate + the action cluster. The
          status badge shows only once settled. */}
      {/* 55px with its rule, as the sidebar's company row: the two lines meet. */}
      <div className="flex h-[55px] shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        {/* The name keeps its place (up to 12rem, then "…"); on a narrow screen
            the pill and badges after it fade out at the action cluster instead of
            running under it. */}
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden [mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]">
          <button
            type="button"
            onClick={onBack}
            aria-label={backLabel}
            className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded-md text-label-secondary transition-colors hover:bg-surface-secondary hover:text-label"
          >
            <IconArrowNarrowLeft className="size-6" />
          </button>
          <h1 className="max-w-48 shrink-0 truncate text-xl/8 font-medium text-label">
            {line.driver.full_name}
          </h1>
          {ratePill ? (
            <span className="inline-flex h-[30px] shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-2 text-sm whitespace-nowrap">
              <span className="font-medium text-label-secondary">{ratePill.label}</span>
              <span className="font-semibold text-label">{ratePill.value}</span>
            </span>
          ) : null}
          {/* Only the terminal state is worth a badge — while unsettled the
              action button already says what the line is. */}
          {line.status === DriverPayrollLineStatus.settled ? (
            <SettlementStatusBadge status={line.status} />
          ) : null}
          {isLocked ? <LockedBadge /> : null}
          <AccountingSyncBadge sync={line.accounting_sync} />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {run ? (
            <span className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line px-3 text-sm text-label whitespace-nowrap">
              <CalendarDays className="size-4 shrink-0 text-label-secondary" aria-hidden />
              {formatApPeriod(run.period_start, run.period_end)}
            </span>
          ) : null}

          {canManagePayroll ? (
            <>
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-[10px]"
                onClick={() =>
                  setSendTarget({
                    dplUuid,
                    driverUuid: line.driver.uuid,
                    driverName: line.driver.full_name,
                  })
                }
              >
                <Send className="mr-1.5 h-3.5 w-3.5" />{" "}
                {existingSubmission ? "Resend" : "Send to driver"}
              </Button>

              <SettlementStatusActions
                status={line.status}
                onTransition={handleTransition}
                onRecall={handleRecall}
                locked={isLocked}
                isPending={busy}
              />
            </>
          ) : null}

          {canManagePayroll && accountingSync.offered ? (
            <AccountingSyncButton
              // The sync reads settled / unsettled: not while that is being changed.
              disabled={busy}
              onSync={() => setSyncRequest(accountingSync.dialogRequest())}
            />
          ) : null}

          {/* Segmented PDF | notes control (Figma 736:18879). */}
          <div className="flex h-9 items-center overflow-hidden rounded-[10px] border border-line">
            <button
              type="button"
              onClick={() => setPdfOpen(true)}
              aria-label="View settlement PDF"
              title="View PDF"
              className="flex h-full w-11 items-center justify-center border-r border-line text-label-secondary transition-colors hover:bg-surface-secondary hover:text-label disabled:opacity-50"
            >
              <IconFile06 className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setNotesOpen(true)}
              aria-label="Settlement notes"
              title="Notes"
              className="flex h-full w-11 items-center justify-center text-label-secondary transition-colors hover:bg-surface-secondary hover:text-label"
            >
              <IconMessageTextSquare className="size-4" />
            </button>
          </div>

          {/* Lock / Unlock / Delete live behind "⋮" — heavier, rarer actions
              kept out of the Send / Settle cluster. */}
          <SettlementMoreMenu
            locked={isLocked}
            settled={line.status === DriverPayrollLineStatus.settled}
            onLock={handleLock}
            onUnlock={handleUnlock}
            onDelete={handleDelete}
            isPending={
              lockMutation.isPending || unlockMutation.isPending || deleteMutation.isPending
            }
          />
        </div>
      </div>

      {/* Why the last sync to the accounting system failed — only then. */}
      <AccountingSyncFailureNotice
        sync={line.accounting_sync}
        className="shrink-0 border-b border-line px-4 py-2"
      />

      {/* Summary strip — identity + earnings breakdown, closing on Payout. */}
      <div className="shrink-0 border-b border-line px-4 py-3">
        {totals ? (
          <SettlementSummaryCards
            totals={totals}
            statementNumber={line.statement_number}
            payrollRunNumber={line.payroll_run.settlement_number}
          />
        ) : (
          <Skeleton className="h-[92px] w-full" />
        )}
      </div>

      {/* Tabbed line-item sections (Trips, Charges, Pay, …). */}
      <div className="flex flex-col px-4 pb-4 pt-3">
        <SettlementLineItems
          dplUuid={dplUuid}
          driverUuid={line.driver.uuid}
          payrollRunUuid={line.payroll_run.uuid}
          /* Two independent things can close editing: the parent run leaving
             draft, and this settlement being frozen. Either alone is enough,
             and every table, panel and column set already reads `editable`. */
          editable={run?.status === PayrollRunStatus.pending && !isLocked && canManagePayroll}
        />
      </div>

      <SendSettlementDialog target={sendTarget} onOpenChange={() => setSendTarget(null)} />

      <SettlementNotesDialog open={notesOpen} onOpenChange={setNotesOpen} dplUuid={dplUuid} />

      <PdfViewerSheet
        open={pdfOpen}
        onOpenChange={setPdfOpen}
        title={`Settlement ${line.statement_number ?? ""}`.trim()}
        description={line.driver.full_name}
        fetchPdf={fetchSettlementPdf}
        downloadFileName={`settlement-${line.statement_number?.trim() || dplUuid}`}
      />

      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />
    </div>
  );
}
