"use client";

import { useState } from "react";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Loader2,
  Lock,
  LockOpen,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";

import { useMe } from "@/entities/user";
import { useBreadcrumbLabel } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { isNotFoundError } from "@/shared/lib/errors";
import { formatDate, formatMoney, formatServerDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  NotInSelectionFallback,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";

import {
  useDeleteEmployeeBalanceMutation,
  useReopenEmployeeBalanceMutation,
} from "../hooks/use-employee-balance-mutations";
import { useEmployeeBalanceQuery } from "../hooks/use-employee-balances-query";
import { formatBalanceMonth } from "../lib/month";
import {
  canDeleteEmployeeBalance,
  canReopenEmployeeBalance,
  employeeBalanceStatus,
  formatInstallmentsLeft,
  isEmployeeBalanceOpen,
  isOwnEmployeeBalance,
} from "../model/employee-balance";
import { EmployeeBalanceCloseDialog } from "./employee-balance-close-dialog";
import { EmployeeBalanceEditDialog } from "./employee-balance-edit-dialog";
import {
  EmployeeBalancePaymentsPanel,
  type EmployeeBalancePaymentsPanelProps,
  EmployeeBalanceSchedulePanel,
} from "./employee-balance-payments-panel";
import { EmployeeBalanceStatusBadge } from "./employee-balance-status-badge";

export interface EmployeeBalanceDetailViewProps {
  balanceUuid: string;
  onBack: () => void;
  onDeleted: () => void;
  /** App-relative path of the list — the "Back" of the not-in-selection fallback. */
  backHref?: string;
  /** App-relative address of an installment's statement (see `EmployeeBalancePaymentsPanel`). */
  statementHref?: EmployeeBalancePaymentsPanelProps["statementHref"];
  /** App-relative address of the pay run that statement is on. */
  runHref?: EmployeeBalancePaymentsPanelProps["runHref"];
}

/** One cell of the balance info grid — same look as the driver balance's. */
function Metric({
  label,
  value,
  emphasis = "default",
  className,
}: {
  label: string;
  value: string;
  emphasis?: "balance" | "default";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-0.5 border-b border-r px-4 py-3", className)}>
      <span className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground/70">
        {label}
      </span>
      <span
        className={
          emphasis === "balance"
            ? "text-xl font-semibold tabular-nums"
            : "text-sm font-medium tabular-nums"
        }
      >
        {value}
      </span>
    </div>
  );
}

const CHIP_CLASS =
  "inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-0.5 text-xs text-muted-foreground";

export function EmployeeBalanceDetailView({
  balanceUuid,
  onBack,
  onDeleted,
  backHref,
  statementHref,
  runHref,
}: EmployeeBalanceDetailViewProps) {
  const { data: balance, isLoading, isError, error } = useEmployeeBalanceQuery(balanceUuid);
  const [editOpen, setEditOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const reopenMutation = useReopenEmployeeBalanceMutation();
  const deleteMutation = useDeleteEmployeeBalanceMutation();
  const canUpdatePermission = useCan(PERMISSIONS.EMPLOYEE_PAY_UPDATE);
  const canDeletePermission = useCan(PERMISSIONS.EMPLOYEE_PAY_PAY);
  const viewerUuid = useMe().user?.uuid ?? null;

  const employeeName = balance ? balance.employee?.full_name?.trim() || "Balance" : undefined;
  useBreadcrumbLabel(balanceUuid, employeeName);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading balance…
      </div>
    );
  }

  if (isError || !balance) {
    // Under a company selection a 404 may be a balance of a company that is
    // not selected; the key carries the scope, so widening refetches on its own.
    if (isNotFoundError(error)) {
      return (
        <NotInSelectionFallback
          title="Balance not found in the selected companies"
          backHref={backHref}
        />
      );
    }
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-8">
        <p className="text-sm text-muted-foreground">This balance could not be loaded.</p>
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to balances
        </Button>
      </div>
    );
  }

  const isOpen = isEmployeeBalanceOpen(balance);
  // Nobody changes their own pay (`403 self_pay`): the person's own balance is read-only.
  const isOwn = isOwnEmployeeBalance(balance.employee?.uuid, viewerUuid);
  const canUpdate = canUpdatePermission && !isOwn;
  // Once an installment sits on a settled statement the balance cannot be
  // deleted (`409 has_payments`) — Close is the way out, so Delete goes.
  const canDelete = canDeletePermission && !isOwn && canDeleteEmployeeBalance(balance);
  // Nothing left = nothing to resume (`409 paid_off`), so Reopen is not offered.
  const canReopen = canReopenEmployeeBalance(balance);
  const showStatusAction = canUpdate && (isOpen || canReopen);

  const handleReopen = () => {
    reopenMutation.mutate(balanceUuid, {
      onSuccess: () => showSuccessToast("Employee balance reopened."),
      onError: (reopenError) => showApiErrorToast(reopenError, "Could not reopen the balance."),
    });
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(balanceUuid);
      showSuccessToast("Employee balance deleted.");
      onDeleted();
    } catch (deleteError) {
      showApiErrorToast(deleteError, "Could not delete the balance.");
      setDeleteOpen(false);
    }
  };

  const busy = reopenMutation.isPending || deleteMutation.isPending;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 h-7 w-fit text-muted-foreground"
          onClick={onBack}
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to balances
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{employeeName}</h1>
          <EmployeeBalanceStatusBadge status={employeeBalanceStatus(balance.status)} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-2">
        <span className={CHIP_CLASS}>
          <Building2 className="h-3.5 w-3.5" aria-hidden />
          <span className="font-medium text-foreground">{balance.company.name}</span>
        </span>
        <span className={CHIP_CLASS}>
          <CalendarDays className="h-3.5 w-3.5" aria-hidden />
          Opened
          <span className="font-medium text-foreground">{formatDate(balance.opened_on)}</span>
        </span>
        {balance.closed_at ? (
          <span className={CHIP_CLASS}>
            <Lock className="h-3.5 w-3.5" aria-hidden />
            Closed
            <span className="font-medium text-foreground">
              {formatServerDate(balance.closed_at)}
            </span>
          </span>
        ) : null}

        <div className="ml-auto flex items-center gap-2">
          {/* One action, so it is a button. The status itself is the badge by
              the name. */}
          {showStatusAction ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8"
              disabled={busy}
              onClick={() => (isOpen ? setCloseOpen(true) : handleReopen())}
            >
              {isOpen ? (
                <>
                  <Lock className="mr-1.5 size-3.5" aria-hidden /> Close balance
                </>
              ) : (
                <>
                  <LockOpen className="mr-1.5 size-3.5" aria-hidden /> Reopen
                </>
              )}
            </Button>
          ) : null}
          {/* The menu only ever holds Edit (update) and Delete (pay) — drop it
              entirely when neither is allowed instead of opening an empty popover. */}
          {(isOpen && canUpdate) || canDelete ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground"
                  disabled={busy}
                  aria-label="Balance actions"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                {isOpen && canUpdate ? (
                  <DropdownMenuItem onSelect={() => setEditOpen(true)}>
                    <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                  </DropdownMenuItem>
                ) : null}
                {canDelete ? (
                  <>
                    {isOpen && canUpdate ? <DropdownMenuSeparator /> : null}
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onSelect={() => setDeleteOpen(true)}
                    >
                      <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-gradient-to-br from-sidebar/60 to-sidebar">
        <div className="-mb-px -mr-px grid grid-cols-3">
          <Metric label="Amount" value={formatMoney(balance.opening_balance)} />
          <Metric label="Total credited" value={formatMoney(balance.total_credited)} />
          {/* On statements that are not settled yet — it comes off when they are. */}
          <Metric label="Pending" value={formatMoney(balance.pending)} />
          <Metric label="Installment" value={formatMoney(balance.installment_amount)} />
          <Metric
            label="After pending"
            value={`${formatMoney(balance.remaining_after_pending)}${
              balance.installments_left > 0
                ? ` · ${formatInstallmentsLeft(balance.installments_left)}`
                : ""
            }`}
          />
          <Metric label="First month" value={formatBalanceMonth(balance.first_month)} />
          {/* Whether money left the company: a paid-out balance is on the ledger. */}
          <Metric
            label="Paid out"
            value={
              balance.paid_out
                ? "Yes — on the ledger under Employee Loans"
                : "No — a debt nothing was paid for"
            }
            className="col-span-full"
          />
          {/* Balance always last, full-width row at the bottom */}
          <Metric
            label="Balance"
            value={formatMoney(balance.balance)}
            emphasis="balance"
            className="col-span-full"
          />
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Updated {formatServerDate(balance.updated_at)}
      </p>

      {isOwn && (canUpdatePermission || canDeletePermission) ? (
        <p className="rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label-secondary">
          This is your own balance: someone else has to change, close or delete it.
        </p>
      ) : null}

      {balance.description ? (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">Description</span>
          <p className="text-sm text-muted-foreground">{balance.description}</p>
        </div>
      ) : null}
      {balance.notes ? (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">Notes</span>
          <p className="text-sm text-muted-foreground">{balance.notes}</p>
        </div>
      ) : null}

      <EmployeeBalancePaymentsPanel
        payments={balance.payments}
        statementHref={statementHref}
        runHref={runHref}
      />
      <EmployeeBalanceSchedulePanel schedule={balance.schedule} isOpen={isOpen} />

      {isOpen && canUpdate ? (
        <>
          <EmployeeBalanceEditDialog
            // A fresh form per saved version, so reopening shows the saved values.
            key={balance.updated_at}
            balance={balance}
            open={editOpen}
            onOpenChange={setEditOpen}
          />
          <EmployeeBalanceCloseDialog
            balanceUuid={balanceUuid}
            open={closeOpen}
            onOpenChange={setCloseOpen}
          />
        </>
      ) : null}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this balance?"
        description="This removes the balance, its installments on unsettled statements and its ledger entry. This cannot be undone."
        confirmLabel="Delete"
        contentClassName="sm:max-w-sm"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
