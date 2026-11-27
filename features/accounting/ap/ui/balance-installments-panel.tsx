"use client";

import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, Undo2 } from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { ConfirmDialog, showErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  InstallmentSplitStatus,
  type InstallmentRead,
  type StatementSummary,
} from "@/shared/api/generated/models";

import { apDriverPayrollLinesApi } from "../api/ap-driver-payroll-lines";
import { apDriverPayrollLinesKeys } from "../api/query-keys";
import { useBalanceInstallmentsQuery } from "../hooks/use-installments-query";
import { useTransitionInstallmentMutation } from "../hooks/use-installment-mutations";
import { formatApDate, formatApMoney } from "../lib/formatters";
import { useScopeKey } from "@/shared/tenancy";

const STATUS_ACCENT: Record<string, string> = {
  applied: "text-accent-green",
  pending: "text-accent-orange",
  skipped: "text-label-tertiary",
  cancelled: "text-destructive",
};

const statusLabel = (status: string) =>
  status.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/**
 * The statement number, opening that settlement.
 *
 * The settlement route is nested under its run and the instalment row carries
 * neither — so the statement is read on click (cached under the key its detail
 * page uses, so the page it lands on does not fetch it again).
 */
function StatementLink({ statement }: { statement: StatementSummary }) {
  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const [isOpening, setIsOpening] = useState(false);

  const label = statement.statement_number?.trim();
  if (!label) return null;

  const open = async () => {
    setIsOpening(true);
    try {
      const line = await queryClient.fetchQuery({
        queryKey: apDriverPayrollLinesKeys.detail(scopeKey, statement.uuid),
        queryFn: () => apDriverPayrollLinesApi.get(statement.uuid),
      });
      const query = searchParams.toString();
      const returnTo = `${pathname}${query ? `?${query}` : ""}`;
      router.push(
        `/accounting/accounts-payable/runs/${line.payroll_run.uuid}/settlements/${statement.uuid}` +
          `?returnTo=${encodeURIComponent(returnTo)}&backLabel=${encodeURIComponent("Back to balance")}`,
      );
      // Left pending on purpose — the row is unmounting into the new page.
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Could not open the statement."));
      setIsOpening(false);
    }
  };

  return (
    <button
      type="button"
      disabled={isOpening}
      onClick={() => void open()}
      className="min-w-0 truncate text-xs font-medium text-primary hover:underline disabled:opacity-60"
    >
      {label}
    </button>
  );
}

function InstallmentRow({
  installment,
  onCancel,
  onRetract,
  isBusy,
}: {
  installment: InstallmentRead;
  /** Void this row. Absent when the viewer can't edit, or the row is settled. */
  onCancel?: () => void;
  /** Put a cancelled row back in line. Absent when the viewer can't edit. */
  onRetract?: () => void;
  isBusy: boolean;
}) {
  const status = String(installment.status ?? "");
  const isCancelled = installment.status === InstallmentSplitStatus.cancelled;
  return (
    <div className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
      <span className="w-16 shrink-0 text-sm tabular-nums text-label-secondary">
        {installment.installment_number}
        <span className="text-label-tertiary">/{installment.total_installments}</span>
      </span>
      <span className="w-28 shrink-0 text-sm font-medium tabular-nums">
        {formatApMoney(installment.amount)}
      </span>
      <Badge variant="outline" className={`font-normal ${STATUS_ACCENT[status] ?? ""}`}>
        {statusLabel(status)}
      </Badge>
      {/* Where it landed. Absent while it is still scheduled, and on a
          vendor-held balance, which is recovered from a bill instead. */}
      {installment.statement ? <StatementLink statement={installment.statement} /> : null}
      {/* A cancelled row's date says nothing — the button to put it back takes
          that place instead. */}
      {isCancelled ? (
        onRetract ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="ml-auto size-7 shrink-0 text-label-tertiary hover:text-label"
            aria-label={`Retract the cancellation of installment ${installment.installment_number}`}
            title="Retract"
            disabled={isBusy}
            onClick={onRetract}
          >
            <Undo2 className="size-3.5" aria-hidden />
          </Button>
        ) : null
      ) : (
        <>
          <span className="ml-auto shrink-0 text-xs text-label-tertiary">
            {installment.applied_on
              ? `Applied ${formatApDate(installment.applied_on)}`
              : "Not applied"}
          </span>
          {onCancel ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 shrink-0 text-label-tertiary hover:text-destructive"
              aria-label={`Cancel installment ${installment.installment_number}`}
              title="Cancel"
              disabled={isBusy}
              onClick={onCancel}
            >
              <Ban className="size-3.5" aria-hidden />
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}

export interface BalanceInstallmentsPanelProps {
  balanceUuid: string;
}

/**
 * The repayment / accrual schedule behind a balance.
 *
 * A balance opened without a plan has none, so the empty state says so rather
 * than looking like a failed load — that is the common case, not an error.
 * Reshaping a schedule happens through the balance's `target_amount`, which
 * moves the *pending* rows and leaves applied ones alone.
 *
 * A row that has not moved money yet can be cancelled. It cannot be marked
 * applied from here: applied means money moved, and money moves through a
 * charge line (collected) or a pay line (handed back) — the endpoint answers
 * 422. Raising that line applies the installment through the normal path.
 */
export function BalanceInstallmentsPanel({ balanceUuid }: BalanceInstallmentsPanelProps) {
  const { rows, isLoading, isError } = useBalanceInstallmentsQuery(balanceUuid);
  const canUpdate = useCan(PERMISSIONS.AP_PAYROLL_UPDATE);
  const transitionMutation = useTransitionInstallmentMutation();
  const [pendingCancel, setPendingCancel] = useState<InstallmentRead | null>(null);

  const runCancel = () => {
    if (!pendingCancel) return;
    transitionMutation.mutate(
      { installmentUuid: pendingCancel.uuid, status: "cancelled" },
      {
        onSuccess: () => showSuccessToast("Installment cancelled."),
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Could not cancel the installment.")),
      },
    );
    setPendingCancel(null);
  };

  // Straight back to pending — undoing a cancellation asks nothing, since it
  // only puts the row back in line for the next sweep.
  const retract = (installment: InstallmentRead) => {
    transitionMutation.mutate(
      { installmentUuid: installment.uuid, status: "pending" },
      {
        onSuccess: () => showSuccessToast("Installment back in line."),
        onError: (error) =>
          showErrorToast(getApiErrorMessage(error, "Could not retract the cancellation.")),
      },
    );
  };

  return (
    <section className="overflow-hidden rounded-xl border border-line">
      <header className="flex items-center justify-between border-b border-line bg-surface-secondary px-4 py-2.5">
        <h3 className="text-sm font-medium text-label">Installments</h3>
        {rows.length ? (
          <span className="text-xs tabular-nums text-label-tertiary">{rows.length} planned</span>
        ) : null}
      </header>

      {isLoading ? (
        <div className="flex flex-col gap-2 p-4">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-2/3" />
        </div>
      ) : isError ? (
        <p className="px-4 py-6 text-center text-sm text-label-secondary">
          Could not load the schedule.
        </p>
      ) : rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-label-secondary">
          No installment plan — this balance is paid down as settlements sweep it.
        </p>
      ) : (
        <div className="max-h-72 overflow-y-auto">
          {rows.map((installment) => (
            <InstallmentRow
              key={installment.uuid}
              installment={installment}
              isBusy={transitionMutation.isPending}
              // An applied row is immutable — its money already moved (409).
              onCancel={
                canUpdate && installment.status !== InstallmentSplitStatus.applied
                  ? () => setPendingCancel(installment)
                  : undefined
              }
              onRetract={canUpdate ? () => retract(installment) : undefined}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={pendingCancel !== null}
        onOpenChange={(open) => {
          if (!open) setPendingCancel(null);
        }}
        title="Cancel this installment?"
        description="The row is voided and the sweep will not take it."
        confirmLabel="Cancel installment"
        pendingLabel="Cancelling…"
        variant="destructive"
        contentClassName="sm:max-w-sm"
        isPending={transitionMutation.isPending}
        onConfirm={runCancel}
      />
    </section>
  );
}
