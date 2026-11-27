"use client";

import { useCallback, useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, Send, Undo2 } from "lucide-react";

import {
  AccountingSyncBadge,
  AccountingSyncButton,
  AccountingSyncDialog,
  AccountingSyncFailureNotice,
  type AccountingSyncDialogRequest,
} from "@/entities/accounting-sync";
import { payTypeHasCommission } from "@/entities/employee";
import { useMe } from "@/entities/user";
import type { EmployeePayLine } from "@/shared/api/generated/models";
import { useBreadcrumbLabel } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { isNotFoundError } from "@/shared/lib/errors";
import { formatMoney } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  CompanyBadge,
  ConfirmDialog,
  LockedBadge,
  NotInSelectionFallback,
  PdfViewerSheet,
  SummaryBreakdownCard,
  SummaryHeadlineCard,
  showApiErrorToast,
  showSuccessToast,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";
import { IconArrowNarrowLeft, IconFile06, IconMessageTextSquare } from "@/shared/ui/icons";

import {
  useLockEmployeePayStatementMutation,
  useUnlockEmployeePayStatementMutation,
  useUnmarkEmployeePayPaidMutation,
} from "../hooks/use-employee-pay-mutations";
import {
  fetchEmployeeStatementPdf,
  type EmployeePayLineRef,
} from "../hooks/use-employee-pay-query";
import {
  useEmployeePayStatementQuery,
  useRemoveEmployeePayStatementMutation,
} from "../hooks/use-employee-pay-runs";
import { useStatementAccountingSync } from "../hooks/use-statement-accounting-sync";
import { useStatementSubmissionQuery } from "../hooks/use-statement-submission";
import { chargesOfKind, deductionsOf } from "../lib/charges";
import { commissionTabLabel } from "../lib/commission-items";
import { payMonthLabel, toPayMonth } from "../lib/month";
import { payRowsOf } from "../lib/pay-rows";
import { payTermsLabel } from "../lib/pay-terms";
import { EMPLOYEE_PAY_STATEMENT_STATUS_CONFIG, payRunAllows } from "../model/pay-run-status";
import { MarkPaidDialog } from "./mark-paid-dialog";
import { PayStatementStatusBadge, StatementAnswerBadge } from "./pay-run-status-badge";
import { SendStatementDialog } from "./send-statement-dialog";
import { StatementChargesTable } from "./statement-charges-table";
import { StatementCommissionTable } from "./statement-commission-table";
import { StatementMoreMenu } from "./statement-more-menu";
import { StatementNotesDialog } from "./statement-notes-dialog";
import { StatementPayTable } from "./statement-pay-table";
import { SectionHeading } from "./statement-table-parts";

function TabLabel({ label, count }: { label: string; count: number }) {
  return (
    <span className="flex items-center gap-1.5">
      {label}
      <span className="inline-flex size-5 items-center justify-center rounded-full bg-surface-card text-xs font-semibold text-label tabular-nums">
        {count}
      </span>
    </span>
  );
}

/**
 * The statement's identity and what its payout is made of: three cards of two
 * rows and Payout (the product owner, 2026-11-24 — even cards rather than a
 * driver's 3/3/3, since Bonus and Advances left them). ID / Payroll run; what
 * was earned; Gross and what came off it. The trips counted show on the tab's
 * count; extra pay is rows of the Pay tab, and advances are recorded on the
 * person's month in HR — they count in Deductions, as on a driver's.
 */
function StatementSummaryCards({ line }: { line: EmployeePayLine }) {
  return (
    // One height for all four — the two-row cards stretch to Payout's and keep
    // their rows in the middle.
    <div className="flex flex-wrap items-stretch gap-2">
      <SummaryBreakdownCard
        className="content-center"
        labelClassName="min-w-[120px]"
        rows={[
          { label: "ID:", value: line.statement_number ?? "—" },
          { label: "Payroll run:", value: line.pay_run?.settlement_number ?? "—" },
        ]}
      />
      <SummaryBreakdownCard
        className="content-center"
        labelClassName="min-w-[120px]"
        rows={[
          { label: "Salary:", value: formatMoney(line.salary_amount) },
          // The pay from the trips — a driver's "Load pay".
          { label: "Commission:", value: formatMoney(line.commission_amount) },
        ]}
      />
      <SummaryBreakdownCard
        className="content-center"
        labelClassName="min-w-[120px]"
        rows={[
          { label: "Gross:", value: formatMoney(line.gross_pay) },
          // Everything taken off — advances and the Charges, Recurring and
          // Balances tabs together — so Gross − Deductions = Payout, as on a
          // driver's statement and in the Statements list.
          { label: "Deductions:", value: formatMoney(deductionsOf(line)) },
        ]}
      />
      <SummaryHeadlineCard label="Payout" value={formatMoney(line.net)} />
    </div>
  );
}

function StatementBody({
  line,
  lineRef,
  statementUuid,
  onBack,
  backLabel,
  onRemoved,
}: {
  line: EmployeePayLine;
  lineRef: EmployeePayLineRef;
  statementUuid: string;
  onBack: () => void;
  backLabel: string;
  onRemoved: () => void;
}) {
  const canUpdate = useCan(PERMISSIONS.EMPLOYEE_PAY_UPDATE);
  const canPayPermission = useCan(PERMISSIONS.EMPLOYEE_PAY_PAY);
  // `can_pay`: the viewer holds `employee_pay:pay` and this is not their own
  // statement — nobody settles their own pay (403 `self_pay`).
  const canPay = line.can_pay === true;
  // It is the viewer's own pay: the person on it, or a permission the line
  // still refuses. Said to whoever would otherwise wonder why the controls are
  // missing — and it keeps "Send to employee" off for someone who may only read
  // pay (the backend refuses sending one's own statement, 422).
  const viewerUuid = useMe().user?.uuid ?? null;
  const isOwn =
    (viewerUuid !== null && viewerUuid === line.employee.uuid) ||
    (canPayPermission && !canPay) ||
    (canUpdate && line.can_edit === false);
  const run = line.pay_run ?? null;
  const allows = payRunAllows(run?.status);
  // Frozen by settling or by hand (`is_locked`); `lock` is the hand lock alone —
  // the one that is lifted by Unlock, while a settled statement leaves through
  // Recall. A hand lock refuses every change on the statement (409 `locked`),
  // settling and taking it off its run included; notes stay open.
  const isLocked = line.is_locked === true;
  const handLocked = line.lock != null;
  const canEdit = canUpdate && !line.paid && !handLocked && allows.edit && line.can_edit !== false;
  // Locking needs what editing needs, less the run: a statement on a reviewed
  // run may be locked too. Never one's own (403 `self_pay`, `can_edit` false).
  const canLockAtAll = canUpdate && line.can_edit !== false;
  const showCompany = useShowCompanyColumn();

  const unmarkMutation = useUnmarkEmployeePayPaidMutation(lineRef);
  const removeMutation = useRemoveEmployeePayStatementMutation();
  const lockMutation = useLockEmployeePayStatementMutation(lineRef);
  const unlockMutation = useUnlockEmployeePayStatementMutation(lineRef);
  const [settleOpen, setSettleOpen] = useState(false);
  const [recallOpen, setRecallOpen] = useState(false);
  // The statement's place in the accounting system (QuickBooks), as a driver
  // settlement's: a pill beside the status, Sync in the action cluster — the
  // platform is picked in the dialog and the sync runs as a background task.
  const accountingSync = useStatementAccountingSync(statementUuid, line);
  const [syncRequest, setSyncRequest] = useState<AccountingSyncDialogRequest | null>(null);
  // Settling books the statement, recalling takes it back out — by itself in
  // automatic mode, a few seconds later.
  const followUpSync = () => {
    if (accountingSync.offered) accountingSync.followUp();
  };
  const [pdfOpen, setPdfOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  // Controlled, so the Pay table's "N trips" link can open the Trips tab.
  const [tab, setTab] = useState("summary");
  const openCommission = useCallback(() => setTab("commission"), []);
  const fetchPdf = useCallback(() => fetchEmployeeStatementPdf(lineRef), [lineRef]);

  const name = line.employee.full_name || "Employee";
  const number = line.statement_number ?? null;
  const canRemove = canEdit && run?.status === "pending";

  // Sending is a submission, as a driver settlement's "Send to driver": who may
  // create one, a numbered statement, never one's own pay (the backend refuses
  // that too). A resend needs `submissions:update` on top.
  const canCreateSubmission = useCan(PERMISSIONS.SUBMISSIONS_CREATE);
  const canReadSubmissions = useCan(PERMISSIONS.SUBMISSIONS_READ);
  const canResend = useCan(PERMISSIONS.SUBMISSIONS_UPDATE);
  const canSend = canCreateSubmission && Boolean(number) && !isOwn;
  const employeeUuid = line.employee.uuid;
  const submissionRef = useMemo(
    () => ({ statementUuid, employeeUuid }),
    [statementUuid, employeeUuid],
  );
  // Read by anyone who may read submissions: it also carries the employee's
  // answer, shown beside the status.
  const { data: submission } = useStatementSubmissionQuery(submissionRef, {
    enabled: canReadSubmissions && Boolean(number),
  });
  const [sendOpen, setSendOpen] = useState(false);
  const hasCommission = payTypeHasCommission(line.pay_type);
  // "Trips" when the commission is counted from loads, as on a driver's statement.
  const commissionLabel = hasCommission ? commissionTabLabel(line.commission_basis) : "Trips";
  const commissionCount = hasCommission ? (line.units_count ?? line.loads_count) : 0;
  // Salary, commission, then each extra pay line — the ones the statement has.
  const payCount = payRowsOf(line).length;
  // What is taken off, split as a driver's statement splits it: typed by hand,
  // raised by a recurring charge, an installment of a balance.
  const chargeCounts = {
    charges: chargesOfKind(line.charges, "one_time").length,
    recurring: chargesOfKind(line.charges, "recurring").length,
    balances: chargesOfKind(line.charges, "balance").length,
  };
  const busy =
    unmarkMutation.isPending ||
    removeMutation.isPending ||
    lockMutation.isPending ||
    unlockMutation.isPending;

  const handleLock = () =>
    lockMutation.mutate(undefined, {
      onSuccess: () => showSuccessToast("Statement locked."),
      onError: (error) => showApiErrorToast(error, "Could not lock the statement."),
    });
  const handleUnlock = () =>
    unlockMutation.mutate(undefined, {
      onSuccess: () => showSuccessToast("Statement unlocked."),
      onError: (error) => showApiErrorToast(error, "Could not unlock the statement."),
    });
  const handleRemove = () =>
    removeMutation.mutate(statementUuid, {
      onSuccess: () => {
        showSuccessToast("Removed from the run.");
        onRemoved();
      },
      onError: (error) => showApiErrorToast(error, "Could not remove the statement."),
    });

  return (
    <div className="-mx-4 -mt-4 flex min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6">
      {/* Header bar — back, the person, what they are paid by + the action cluster.
          The status badge shows only once settled. */}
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
          <h1 className="max-w-48 shrink-0 truncate text-xl/8 font-medium text-label">{name}</h1>
          {/* What the person is paid by — where a driver's statement says "Percent: 34%". */}
          <span className="inline-flex h-[30px] shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-2 text-sm whitespace-nowrap">
            <span className="font-medium text-label-secondary">Pay:</span>
            <span className="font-semibold text-label">{payTermsLabel(line)}</span>
          </span>
          {line.paid ? <PayStatementStatusBadge settled /> : null}
          {/* As on a driver's statement: frozen, by settling or by hand. */}
          {isLocked ? <LockedBadge /> : null}
          <AccountingSyncBadge sync={line.accounting_sync} />
          <StatementAnswerBadge status={submission?.approval_status} />
          {showCompany ? <CompanyBadge company={line.company} className="ml-2" /> : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line px-3 text-sm text-label whitespace-nowrap">
            <CalendarDays className="size-4 shrink-0 text-label-secondary" aria-hidden />
            {payMonthLabel(line.month)}
          </span>

          {canSend && (!submission || canResend) ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0 rounded-[10px]"
              onClick={() => setSendOpen(true)}
            >
              <Send className="mr-1.5 size-3.5" />
              {submission ? "Resend" : "Send to employee"}
            </Button>
          ) : null}

          {canPay && !line.paid && !handLocked && allows.settle ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={cn(
                "h-9 shrink-0 rounded-[10px]",
                EMPLOYEE_PAY_STATEMENT_STATUS_CONFIG.settled.textClassName,
              )}
              disabled={busy}
              onClick={() => setSettleOpen(true)}
            >
              Settle
            </Button>
          ) : null}

          {canPay && line.paid && allows.recall ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0 rounded-[10px]"
              disabled={busy}
              onClick={() => setRecallOpen(true)}
            >
              <Undo2 className="mr-1.5 size-3.5" />
              Recall
            </Button>
          ) : null}

          {canUpdate && accountingSync.offered ? (
            <AccountingSyncButton
              // The sync reads settled / unsettled: not while that is being changed.
              disabled={busy}
              onSync={() => setSyncRequest(accountingSync.dialogRequest())}
            />
          ) : null}

          {/* Segmented PDF | notes control, as on a driver's statement. */}
          <div className="flex h-9 items-center overflow-hidden rounded-[10px] border border-line">
            <button
              type="button"
              onClick={() => setPdfOpen(true)}
              aria-label="View statement PDF"
              title="View PDF"
              className="flex h-full w-11 items-center justify-center border-r border-line text-label-secondary transition-colors hover:bg-surface-secondary hover:text-label"
            >
              <IconFile06 className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setNotesOpen(true)}
              aria-label="Statement notes"
              title="Notes"
              className="flex h-full w-11 items-center justify-center text-label-secondary transition-colors hover:bg-surface-secondary hover:text-label"
            >
              <IconMessageTextSquare className="size-4" />
            </button>
          </div>

          {/* Lock / Unlock / Remove from run behind "⋮", as on a driver's statement. */}
          <StatementMoreMenu
            canLock={canLockAtAll && !isLocked}
            canUnlock={canLockAtAll && handLocked}
            canRemove={canRemove}
            name={name}
            onLock={handleLock}
            onUnlock={handleUnlock}
            onRemove={handleRemove}
            isPending={busy}
          />
        </div>
      </div>

      {/* Why the last sync to the accounting system failed — only then. */}
      <AccountingSyncFailureNotice
        sync={line.accounting_sync}
        className="shrink-0 border-b border-line px-4 py-2"
      />

      <div className="shrink-0 border-b border-line px-4 py-3">
        <StatementSummaryCards line={line} />
      </div>

      <div className="flex flex-col px-4 pt-3 pb-4">
        <Tabs value={tab} onValueChange={setTab} className="w-full gap-0">
          {/* A driver's statement's tabs, in its order, less the ones that are
              about a truck (Fuel, Toll, Accessories). Trips = the loads the
              commission is counted from. The activity is behind the notes
              button, as there. */}
          <TabsList className="relative z-10">
            <TabsTrigger value="summary">Summary</TabsTrigger>
            {/* Always there, as on a driver's statement; empty on a fixed salary. */}
            <TabsTrigger value="commission">
              <TabLabel label={commissionLabel} count={commissionCount} />
            </TabsTrigger>
            <TabsTrigger value="charges">
              <TabLabel label="Charges" count={chargeCounts.charges} />
            </TabsTrigger>
            <TabsTrigger value="recurring">
              <TabLabel label="Recurring" count={chargeCounts.recurring} />
            </TabsTrigger>
            <TabsTrigger value="pay">
              <TabLabel label="Pay" count={payCount} />
            </TabsTrigger>
            <TabsTrigger value="balances">
              <TabLabel label="Balances" count={chargeCounts.balances} />
            </TabsTrigger>
          </TabsList>

          {/* Summary: the money tables one under another, each under its name —
              a driver's Trips, Charges, Pay, Balances. They ARE the tabs' tables
              (same components, same writes), not copies. */}
          <TabsContent value="summary">
            {/* Spaced as a driver's Summary: 24px between the tables. */}
            <div className="flex flex-col gap-6 pt-3">
              {/* No "settled and locked" / "the run is locked" banner: a driver's
                  statement has none, and the product owner took them off (2026-11-24) —
                  the missing buttons and the "Settled" badge say it. */}
              {isOwn ? (
                <p className="rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label-secondary">
                  This is your own pay: someone else has to change it and settle it.
                </p>
              ) : null}
              <StatementCommissionTable
                lineRef={lineRef}
                countsNothing={!hasCommission}
                heading={<SectionHeading title={commissionLabel} count={commissionCount} />}
              />
              <StatementChargesTable
                line={line}
                lineRef={lineRef}
                canEdit={canEdit}
                kind="one_time"
                heading={<SectionHeading title="Charges" count={chargeCounts.charges} />}
              />
              <StatementPayTable
                line={line}
                lineRef={lineRef}
                canEdit={canEdit}
                onOpenCommission={openCommission}
                heading={<SectionHeading title="Pay" count={payCount} />}
              />
              <StatementChargesTable
                line={line}
                lineRef={lineRef}
                canEdit={canEdit}
                kind="balance"
                heading={<SectionHeading title="Balances" count={chargeCounts.balances} />}
              />
            </div>
          </TabsContent>
          <TabsContent value="commission">
            <StatementCommissionTable lineRef={lineRef} countsNothing={!hasCommission} />
          </TabsContent>
          <TabsContent value="charges">
            <StatementChargesTable
              line={line}
              lineRef={lineRef}
              canEdit={canEdit}
              kind="one_time"
            />
          </TabsContent>
          <TabsContent value="recurring">
            <StatementChargesTable
              line={line}
              lineRef={lineRef}
              canEdit={canEdit}
              kind="recurring"
            />
          </TabsContent>
          <TabsContent value="pay">
            <StatementPayTable
              line={line}
              lineRef={lineRef}
              canEdit={canEdit}
              onOpenCommission={openCommission}
            />
          </TabsContent>
          <TabsContent value="balances">
            <StatementChargesTable line={line} lineRef={lineRef} canEdit={canEdit} kind="balance" />
          </TabsContent>
        </Tabs>
      </div>

      <MarkPaidDialog
        open={settleOpen}
        onOpenChange={setSettleOpen}
        line={line}
        lineRef={lineRef}
        wording="settle"
        onPaid={followUpSync}
      />

      <ConfirmDialog
        open={recallOpen}
        onOpenChange={setRecallOpen}
        title="Recall this statement?"
        description="Sends it back to unsettled so its figures can be changed again, and removes the ledger entry of its net; entries of its advances stay. A balance installment on it goes back on the balance."
        confirmLabel="Recall"
        pendingLabel="Recalling…"
        variant="default"
        contentClassName="sm:max-w-sm"
        isPending={unmarkMutation.isPending}
        onConfirm={() => {
          unmarkMutation.mutate(undefined, {
            onSuccess: () => {
              showSuccessToast("Statement recalled to unsettled.");
              followUpSync();
            },
            onError: (error) => showApiErrorToast(error, "Could not recall the statement."),
          });
          setRecallOpen(false);
        }}
      />

      {notesOpen ? (
        <StatementNotesDialog
          statementUuid={statementUuid}
          lineRef={lineRef}
          onClose={() => setNotesOpen(false)}
        />
      ) : null}

      <PdfViewerSheet
        open={pdfOpen}
        onOpenChange={setPdfOpen}
        title={`Statement ${number ?? ""}${line.paid ? "" : " (draft)"}`.trim()}
        description={`${name} · ${payMonthLabel(line.month)}`}
        fetchPdf={fetchPdf}
        downloadFileName={number ?? `statement-${statementUuid}`}
      />

      <AccountingSyncDialog request={syncRequest} onClose={() => setSyncRequest(null)} />

      {canSend ? (
        <SendStatementDialog
          open={sendOpen}
          onOpenChange={setSendOpen}
          submissionRef={submissionRef}
          employeeName={name}
        />
      ) : null}
    </div>
  );
}

export interface EmployeePayStatementDetailViewProps {
  statementUuid: string;
  runUuid: string;
  /** Back navigation (the header arrow and the error state). */
  onBack: () => void;
  /** Label of the back button. Defaults to "Back to run". */
  backLabel?: string;
  /** Navigate away after the statement is taken off its run. */
  onRemoved: () => void;
  /** App-relative path of the statements list — the "Back" of the not-in-selection fallback. */
  backHref?: string;
}

/**
 * One person's statement on a payroll run — the page a driver's settlement
 * has, for an office employee: the header with what the person is paid by,
 * the Settled / Locked / QuickBooks / employee's-answer badges, Send to
 * employee, Settle / Recall, Sync, the PDF | notes pair (the thread of notes
 * and the activity are behind the second) and "⋮" (Lock / Unlock / Remove
 * from run); the summary strip, and a driver's statement's tabs: Summary (the
 * money tables one under another); Trips — the loads the commission is
 * counted from, each with its pay rate and its commission; Charges,
 * Recurring and Balances — what is taken off, one kind per tab; Pay —
 * salary, commission and the extra pay lines. No Fuel, Toll or Accessories (a
 * truck's), and no tab for advances (they are recorded on the person's month
 * in HR). The figures change while the run is pending and the statement is
 * not locked; settling posts the net to the ledger; a settled statement is
 * recalled until its run is paid.
 */
export function EmployeePayStatementDetailView({
  statementUuid,
  runUuid,
  onBack,
  backLabel = "Back to run",
  onRemoved,
  backHref,
}: EmployeePayStatementDetailViewProps) {
  // One read, by the statement's own uuid. Every write on this page goes to
  // the statement's routes too and puts the line it answers under this key.
  const { data: line, isLoading, isError, error } = useEmployeePayStatementQuery(statementUuid);
  // Addressed as a statement: no month, no company in any request. A stable
  // reference, so what depends on it (the PDF fetch) is not rebuilt per render.
  const userUuid = line?.employee.uuid;
  const companyUuid = line?.company.uuid;
  const month = line?.month;
  const lineRef = useMemo<EmployeePayLineRef | null>(
    () =>
      userUuid && companyUuid && month
        ? { userUuid, month: toPayMonth(month), companyUuid, statementUuid }
        : null,
    [userUuid, companyUuid, month, statementUuid],
  );

  useBreadcrumbLabel(runUuid, line?.pay_run?.settlement_number || undefined);
  useBreadcrumbLabel(statementUuid, line?.statement_number || (line ? "Statement" : undefined));

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }

  if (isError || !line || !lineRef) {
    // Under a company selection a 404 may be a statement of a company that is
    // not selected; the key carries the scope, so widening refetches on its own.
    if (isNotFoundError(error)) {
      return (
        <NotInSelectionFallback
          title="Statement not found in the selected companies"
          backHref={backHref}
        />
      );
    }
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-8">
        <p className="text-sm text-muted-foreground">This statement could not be loaded.</p>
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> {backLabel}
        </Button>
      </div>
    );
  }

  return (
    <StatementBody
      line={line}
      lineRef={lineRef}
      statementUuid={statementUuid}
      onBack={onBack}
      backLabel={backLabel}
      onRemoved={onRemoved}
    />
  );
}
