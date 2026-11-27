"use client";

import { useState } from "react";
import { ArrowLeft, CalendarDays, Plus, Send } from "lucide-react";

import type {
  EmployeePayLine,
  EmployeePayRunRead,
  EmployeePayRunTotals,
} from "@/shared/api/generated/models";
import { useBreadcrumbLabel } from "@/shared/hooks";
import { isNotFoundError } from "@/shared/lib/errors";
import { formatMoney, formatServerDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  CompanyBadge,
  NotInSelectionFallback,
  SummaryBreakdownCard,
  SummaryHeadlineCard,
  showApiErrorToast,
  showSuccessToast,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconArrowNarrowLeft } from "@/shared/ui/icons";

import {
  useChangeEmployeePayRunStatusMutation,
  useDeleteEmployeePayRunMutation,
  useEmployeePayRunQuery,
  useEmployeePayRunTotalsQuery,
  useInfiniteEmployeePayStatementsQuery,
} from "../hooks/use-employee-pay-runs";
import { payMonthLabel, toPayMonth } from "../lib/month";
import { EMPLOYEE_PAY_RUN_STATUS_CONFIG, type EmployeePayRunStatus } from "../model/pay-run-status";
import { CreateEmployeePayRunView } from "./create-pay-run-view";
import { PayRunMoreMenu, PayRunStatusActions } from "./pay-run-actions";
import { SendRunStatementsDialog } from "./send-run-statements-dialog";
import { PayRunStatusBadge } from "./pay-run-status-badge";
import { EmployeePayStatementsTable } from "./pay-statements-table";

/** "Ada Lovelace, Dec 05, 2026", either half alone; empty when the run has neither. */
const whoAndWhen = (name: string | null | undefined, at: string | null | undefined): string =>
  [name?.trim(), at ? formatServerDate(at) : null].filter(Boolean).join(", ");

/**
 * Who created and reviewed the run and when it was marked paid — one line
 * under the totals; a step the run has not reached is left out.
 */
function PayRunHistoryLine({ run }: { run: EmployeePayRunRead }) {
  const parts = [
    ["Created", whoAndWhen(run.created_by?.full_name, run.created_at)],
    ["Reviewed", whoAndWhen(run.reviewed_by?.full_name, run.reviewed_at)],
    ["Marked paid", whoAndWhen(null, run.paid_at)],
  ].filter(([, value]) => value);
  if (parts.length === 0) return null;
  return (
    <p className="text-sm text-label-secondary">
      {parts.map(([label, value], index) => (
        <span key={label}>
          {index > 0 ? " · " : null}
          {label} <span className="text-label">{value}</span>
        </span>
      ))}
    </p>
  );
}

/** The run's summary strip: who is on it, what the pay is made of, and the net. */
function PayRunSummaryCards({ totals }: { totals: EmployeePayRunTotals }) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      <SummaryBreakdownCard
        rows={[
          { label: "Employees:", value: String(totals.statement_count) },
          { label: "Settled:", value: String(totals.settled_count) },
          { label: "Unsettled:", value: String(totals.unsettled_count) },
        ]}
      />
      <SummaryBreakdownCard
        rows={[
          { label: "Salary:", value: formatMoney(totals.total_salary) },
          { label: "Commission:", value: formatMoney(totals.total_commission) },
          { label: "Extra pay:", value: formatMoney(totals.total_bonus) },
        ]}
      />
      <SummaryBreakdownCard
        rows={[
          { label: "Gross:", value: formatMoney(totals.total_gross) },
          { label: "Advances:", value: formatMoney(totals.total_advance) },
          { label: "Charges:", value: formatMoney(totals.total_charge) },
        ]}
      />
      <SummaryBreakdownCard
        rows={[
          { label: "Deductions:", value: formatMoney(totals.total_deductions) },
          { label: "Paid:", value: formatMoney(totals.settled_net) },
          { label: "Still to pay:", value: formatMoney(totals.unsettled_net) },
        ]}
      />
      <SummaryHeadlineCard label="Net" value={formatMoney(totals.total_net)} />
    </div>
  );
}

export interface EmployeePayRunDetailViewProps {
  runUuid: string;
  onBack: () => void;
  /** Navigate away after the run is deleted. */
  onDeleted: () => void;
  /** Open a statement's page. */
  onOpenStatement: (line: EmployeePayLine) => void;
  /** App-relative path of the runs list — the "Back" of the not-in-selection fallback. */
  backHref?: string;
}

/**
 * One employee pay run: its number and month, the lifecycle controls, the
 * totals and its statements — the page a driver payroll run has, for office
 * employees. While the run is pending, people are added from the same picker
 * the "New pay run" page is, and a statement can be taken off.
 */
export function EmployeePayRunDetailView({
  runUuid,
  onBack,
  onDeleted,
  onOpenStatement,
  backHref,
}: EmployeePayRunDetailViewProps) {
  const { data: run, isLoading, isError, error } = useEmployeePayRunQuery(runUuid);
  const { data: totals } = useEmployeePayRunTotalsQuery(runUuid);

  useBreadcrumbLabel(runUuid, run?.settlement_number || (run ? "Draft run" : undefined));

  const statusMutation = useChangeEmployeePayRunStatusMutation();
  const deleteMutation = useDeleteEmployeePayRunMutation();
  const [adding, setAdding] = useState(false);
  const canUpdate = useCan(PERMISSIONS.EMPLOYEE_PAY_UPDATE);
  const canPay = useCan(PERMISSIONS.EMPLOYEE_PAY_PAY);
  // Sending is a submission per statement: who may create one (BAC-547 Part 5.1).
  const canSend = useCan(PERMISSIONS.SUBMISSIONS_CREATE);
  const [sending, setSending] = useState(false);
  const showCompany = useShowCompanyColumn();
  // A run holding a hand-locked statement can't be deleted (409 `locked`). The
  // run's statements (first page — a run is rarely bigger) say whether one is;
  // past that page the backend's refusal names them.
  const { rows: statementRows } = useInfiniteEmployeePayStatementsQuery({ run_uuid: runUuid });
  const holdsLockedStatement = statementRows.some((statement) => statement.lock != null);

  const changeStatus = (status: EmployeePayRunStatus) => {
    statusMutation.mutate(
      { runUuid, status },
      {
        onSuccess: () =>
          showSuccessToast(`Run ${EMPLOYEE_PAY_RUN_STATUS_CONFIG[status].label.toLowerCase()}.`),
        // 409 `invalid_transition`, 403 `self_pay` on a walk back over the
        // viewer's own paid statement — the backend's own sentence.
        onError: (error) => showApiErrorToast(error, "Status change was rejected."),
      },
    );
  };

  const deleteRun = () => {
    deleteMutation.mutate(runUuid, {
      onSuccess: () => {
        showSuccessToast("Payroll run deleted.");
        onDeleted();
      },
      onError: (error) => showApiErrorToast(error, "Could not delete the run."),
    });
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 p-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }

  if (isError || !run) {
    // Under a company selection a 404 may be a run of a company that is not
    // selected; the key carries the scope, so widening refetches on its own.
    if (isNotFoundError(error)) {
      return (
        <NotInSelectionFallback
          title="Payroll run not found in the selected companies"
          backHref={backHref}
        />
      );
    }
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-8">
        <p className="text-sm text-muted-foreground">This payroll run could not be loaded.</p>
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to runs
        </Button>
      </div>
    );
  }

  const isPending = run.status === "pending";

  if (adding && isPending && canUpdate) {
    return (
      <CreateEmployeePayRunView
        target={{
          kind: "add-to-run",
          runUuid,
          runNumber: run.settlement_number ?? null,
          companyUuid: run.company.uuid,
          month: toPayMonth(run.month),
        }}
        onCreated={() => setAdding(false)}
        onCancel={() => setAdding(false)}
      />
    );
  }

  return (
    // Full-bleed detail frame, as a driver payroll run's: cancel the tenant
    // shell's padding, re-inset 16px, full-width dividers between the sections.
    <div className="-mx-4 -mt-4 flex min-h-0 flex-col md:-mx-6 lg:-mx-8 lg:-mt-6">
      {/* 55px with its rule, as the sidebar's company row: the two lines meet. */}
      <div className="flex h-[55px] shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to payroll runs"
            className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded-md text-label-secondary transition-colors hover:bg-surface-secondary hover:text-label"
          >
            <IconArrowNarrowLeft className="size-6" />
          </button>
          <h1 className="truncate text-xl/8 font-medium text-label">
            {run.settlement_number ?? "Draft payroll run"}
          </h1>
          {/* Said outright: the buttons on the right show only to a holder of
              `employee_pay:pay`, so they cannot be what tells a reader the status. */}
          <PayRunStatusBadge status={run.status} />
          {showCompany ? <CompanyBadge company={run.company} className="ml-2" /> : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line px-3 text-sm text-label whitespace-nowrap">
            <CalendarDays className="size-4 shrink-0 text-label-secondary" aria-hidden />
            {payMonthLabel(run.month)}
          </span>

          {canSend && run.statement_count > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0 rounded-[10px]"
              onClick={() => setSending(true)}
            >
              <Send className="mr-1.5 size-3.5" />
              Send statements
            </Button>
          ) : null}

          {canPay ? (
            <PayRunStatusActions
              status={run.status}
              unsettledCount={Math.max(run.statement_count - run.settled_count, 0)}
              onSelect={changeStatus}
              isPending={statusMutation.isPending}
            />
          ) : null}

          <PayRunMoreMenu
            status={run.status}
            settledCount={run.settled_count}
            canRetract={canPay}
            canDelete={canUpdate && isPending && run.settled_count === 0 && !holdsLockedStatement}
            onRetract={changeStatus}
            onDelete={deleteRun}
            isPending={statusMutation.isPending || deleteMutation.isPending}
          />
        </div>
      </div>

      <div className="flex shrink-0 flex-col gap-3 border-b border-line px-4 py-3">
        {totals ? <PayRunSummaryCards totals={totals} /> : <Skeleton className="h-[92px] w-full" />}
        <PayRunHistoryLine run={run} />
      </div>

      <div className="flex flex-col px-4 pb-4">
        <EmployeePayStatementsTable
          runUuid={runUuid}
          onOpenStatement={onOpenStatement}
          editable={isPending && canUpdate}
          toolbarAfterSettings={
            isPending && canUpdate ? (
              <Button size="sm" className="h-9 rounded-[10px]" onClick={() => setAdding(true)}>
                <Plus className="mr-1.5 h-4 w-4" /> Add employees
              </Button>
            ) : null
          }
        />
      </div>

      {canSend ? (
        <SendRunStatementsDialog
          open={sending}
          onOpenChange={setSending}
          runUuid={runUuid}
          runNumber={run.settlement_number ?? null}
        />
      ) : null}
    </div>
  );
}
