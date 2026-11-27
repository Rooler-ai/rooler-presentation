"use client";

import { useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Loader2,
  Lock,
  LockOpen,
  MoreHorizontal,
  Pencil,
  Tag,
  Trash2,
  Undo2,
} from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import { cn } from "@/shared/lib/cn";
import { useBreadcrumbLabel } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { BalanceStatus } from "@/shared/api/generated/models";

import { useDriverBalanceQuery } from "../hooks/use-driver-balances-query";
import {
  useDeleteDriverBalanceMutation,
  useReopenDriverBalanceMutation,
} from "../hooks/use-driver-balance-mutations";
import { formatApDate, formatApMoney } from "../lib/formatters";
import { formatBalanceOwner, type BalanceOwnerKind } from "../model/driver-balance";
import { BalanceInstallmentsPanel } from "./balance-installments-panel";
import { DriverBalanceStatusBadge } from "./driver-balance-status-badge";
import { DriverBalanceEditDialog } from "./driver-balance-edit-dialog";
import { DriverBalanceCloseDialog } from "./driver-balance-close-dialog";
import { ReturnBalanceDialog } from "./return-balance-dialog";

export interface DriverBalanceDetailViewProps {
  balanceUuid: string;
  onBack: () => void;
  onDeleted: () => void;
  /** Rendered inside a drawer/sheet — hides the top "Back" button (the shell
   * provides its own close affordance). */
  embedded?: boolean;
}

/** One cell of the balance info grid — same look as `PayrollTotalsPanel`. */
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

export function DriverBalanceDetailView({
  balanceUuid,
  onBack,
  onDeleted,
  embedded = false,
}: DriverBalanceDetailViewProps) {
  const { data: balance, isLoading, isError } = useDriverBalanceQuery(balanceUuid);
  const [editOpen, setEditOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);

  const reopenMutation = useReopenDriverBalanceMutation();
  const deleteMutation = useDeleteDriverBalanceMutation();
  const canUpdate = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  const canDelete = useCan(PERMISSIONS.AP_PAYROLL_DELETE);

  const ownerKind: BalanceOwnerKind = balance?.driver ? "driver" : "vendor";
  const ownerName = balance
    ? (balance.driver?.full_name ?? balance.vendor?.name ?? "Balance")
    : undefined;
  useBreadcrumbLabel(balanceUuid, ownerName);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 p-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading balance…
      </div>
    );
  }

  if (isError || !balance) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-8">
        <p className="text-sm text-muted-foreground">This balance could not be loaded.</p>
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to balances
        </Button>
      </div>
    );
  }

  const isOpen = balance.status === BalanceStatus.open;
  // Only an account actually holding their money can hand any back; the
  // endpoint answers `BalanceNothingToReturn` otherwise.
  const holdsTheirMoney = Number(balance.balance) < 0;

  const handleReopen = () => {
    reopenMutation.mutate(balanceUuid, {
      onSuccess: () => showSuccessToast("Driver balance reopened."),
      onError: (error) => showErrorToast(getErrorMessage(error)),
    });
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(balanceUuid);
      showSuccessToast("Driver balance deleted.");
      onDeleted();
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const busy = reopenMutation.isPending || deleteMutation.isPending;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        {embedded ? null : (
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 h-7 w-fit text-muted-foreground"
            onClick={onBack}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to balances
          </Button>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{ownerName}</h1>
          <DriverBalanceStatusBadge status={balance.status} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-2">
        <span className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-0.5 text-xs">
          <Tag className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          <span className="font-medium">{balance.financial_type.name}</span>
        </span>
        {balance.opened_at ? (
          <span className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-0.5 text-xs text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden />
            Opened
            <span className="font-medium text-foreground">{formatApDate(balance.opened_at)}</span>
          </span>
        ) : null}
        {balance.closed_at ? (
          <span className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-0.5 text-xs text-muted-foreground">
            <Lock className="h-3.5 w-3.5" aria-hidden />
            Closed
            <span className="font-medium text-foreground">{formatApDate(balance.closed_at)}</span>
          </span>
        ) : null}

        <div className="ml-auto flex items-center gap-2">
          {/* One action, so it is a button. The status itself is the badge by
              the name — a dropdown repeated it and hid the only thing you can
              do behind a click. */}
          {canUpdate ? (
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
          {/* The menu only ever holds Edit (update) and Delete — drop it entirely
              when neither is allowed instead of opening an empty popover. */}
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
                {isOpen && canUpdate && holdsTheirMoney ? (
                  <DropdownMenuItem onSelect={() => setReturnOpen(true)}>
                    <Undo2 className="mr-2 h-3.5 w-3.5" /> Return money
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
        {/* Fixed grid — empty optional fields show "—" so rows stay even. */}
        <div className="-mb-px -mr-px grid grid-cols-3">
          {/* The sign of `balance` says who owes whom, and the label has already
              read it ("Company holds", "Driver owes") — so the figure under it is
              the amount itself. "Company holds -$500.00" read as holding less
              than nothing. The signed figure stays in the Balance row below. */}
          <Metric
            label={formatBalanceOwner(balance.balance, ownerKind)}
            value={formatApMoney(Math.abs(Number(balance.balance)))}
          />
          <Metric label="Total debited" value={formatApMoney(balance.total_debited)} />
          <Metric label="Total credited" value={formatApMoney(balance.total_credited)} />
          {/* The positive figures the API now returns for display — an escrow
              holding $2,500 reads 2,500, not -2,500. */}
          <Metric label="Opening" value={formatApMoney(balance.opening_amount)} />
          <Metric label="Target" value={formatApMoney(balance.target_amount)} />
          <Metric
            label={balance.is_returning ? "To return" : "To collect"}
            value={formatApMoney(balance.remaining_amount)}
          />
          {/* The fact that separates an escrow from an overpaid loan — same
              negative number, opposite obligation. Fixed at creation. */}
          <Metric
            label="At the end"
            value={balance.is_refundable ? "Goes back to them" : "Repaid to the company"}
          />
          {/* Count and per-installment amount read as one figure — "3 × $100". */}
          <Metric
            label="Installments"
            value={
              balance.total_installments != null
                ? `${balance.total_installments} × ${formatApMoney(balance.installment_amount)}`
                : "—"
            }
          />
          {/* Balance always last, full-width row at the bottom */}
          <Metric
            label="Balance"
            value={formatApMoney(balance.balance)}
            emphasis="balance"
            className="col-span-full"
          />
        </div>
      </div>

      <p className="text-xs text-muted-foreground">Updated {formatApDate(balance.updated_at)}</p>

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

      <BalanceInstallmentsPanel balanceUuid={balanceUuid} />

      <DriverBalanceEditDialog balance={balance} open={editOpen} onOpenChange={setEditOpen} />
      <DriverBalanceCloseDialog
        balanceUuid={balanceUuid}
        open={closeOpen}
        onOpenChange={setCloseOpen}
      />
      <ReturnBalanceDialog
        balance={balance}
        ownerKind={ownerKind}
        open={returnOpen}
        onOpenChange={setReturnOpen}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this balance?"
        description="This soft-deletes the balance and removes it from the ledger. This cannot be undone."
        confirmLabel="Delete"
        contentClassName="sm:max-w-sm"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
