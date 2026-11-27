"use client";

import { formatUnitCount, isManualBasis } from "@/entities/employee";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { formatDate, formatMoney } from "@/shared/lib/format";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Skeleton } from "@/shared/ui/components/skeleton";

import {
  useEmployeePayCommissionItemsQuery,
  type EmployeePayLineRef,
} from "../hooks/use-employee-pay-query";
import { commissionItemHref, commissionRateLabel } from "../lib/commission-items";
import { payMonthLabel } from "../lib/month";

/**
 * What a line's commission was counted from, whatever its basis: the loads the
 * person dispatched or their team delivered, the drivers hired from their
 * candidates. Each item carries the day that puts it in the month, its money
 * and its share. A paid month shows the items counted on the day of payment
 * (`frozen`).
 */
export function CommissionItemsDialog({
  lineRef,
  employeeName,
  onClose,
}: {
  /** The line whose commission to explain; `null` keeps the dialog closed. */
  lineRef: EmployeePayLineRef | null;
  employeeName?: string | null;
  onClose: () => void;
}) {
  const { data, isLoading, isError, error, refetch } = useEmployeePayCommissionItemsQuery(lineRef);
  const items = data?.items ?? [];
  const isManual = isManualBasis(data?.commission_basis);
  const rate = data ? commissionRateLabel(data) : null;
  // Hired drivers carry no money of their own: the column would be all zeros.
  const hasAmounts = items.some((item) => Number(item.amount) !== 0);

  return (
    <Dialog open={lineRef !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="flex max-h-[85vh] flex-col gap-0 rounded-3xl p-0 sm:max-w-[920px]"
      >
        <div className="flex h-[54px] shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3">
          <DialogTitle className="truncate text-xl leading-8 font-medium text-label">
            Commission · {employeeName || "Employee"} · {payMonthLabel(lineRef?.month)}
          </DialogTitle>
          <DialogClose className="shrink-0 text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          {isLoading ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-10 rounded-xl" />
              <Skeleton className="h-10 rounded-xl" />
              <Skeleton className="h-10 rounded-xl" />
            </div>
          ) : isError ? (
            <div className="flex flex-col items-start gap-2 py-6">
              <p className="text-sm text-label-secondary">
                {getApiErrorMessage(error, "Failed to load what the commission is counted from")}
              </p>
              <Button variant="outline" size="sm" onClick={() => void refetch()}>
                Try again
              </Button>
            </div>
          ) : data ? (
            <>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
                {data.basis_label ? (
                  <span className="text-label-secondary">
                    Counted from <span className="font-medium text-label">{data.basis_label}</span>
                  </span>
                ) : null}
                {isManual ? null : (
                  <>
                    <span className="text-label-secondary">
                      Counted{" "}
                      <span className="font-medium text-label">
                        {formatUnitCount(data.units_count, data.unit_label)}
                      </span>
                    </span>
                    {hasAmounts ? (
                      <span className="text-label-secondary">
                        Total{" "}
                        <span className="font-medium text-label tabular-nums">
                          {formatMoney(data.base_amount)}
                        </span>
                      </span>
                    ) : null}
                    <span className="text-label-secondary">
                      Commission at {rate}{" "}
                      <span className="font-medium text-label tabular-nums">
                        {formatMoney(data.commission_calculated)}
                      </span>
                    </span>
                  </>
                )}
              </div>

              {data.frozen ? (
                <p className="rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label-secondary">
                  This month is paid: the list shows what was counted on the day of payment. A
                  change made since then is not in it.
                </p>
              ) : null}

              {isManual ? (
                <p className="py-8 text-center text-sm text-label-tertiary">
                  This commission is typed each month, so nothing is counted for it.
                </p>
              ) : items.length === 0 ? (
                <p className="py-8 text-center text-sm text-label-tertiary">
                  Nothing counts for this month yet.{" "}
                  {data.unit_label === "load"
                    ? "A load counts when it is completed or invoiced and was delivered in the month."
                    : "A hired driver counts in the month they were hired."}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[680px] text-sm">
                    <thead>
                      <tr className="border-b border-line bg-surface-secondary text-left text-xs font-medium text-label-secondary">
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">What</th>
                        <th className="px-3 py-2">Date</th>
                        {hasAmounts ? <th className="px-3 py-2 text-right">Amount</th> : null}
                        <th className="px-3 py-2 text-right">Commission</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {items.map((item, index) => {
                        const href = commissionItemHref(item);
                        const reference = item.reference || "Open";
                        return (
                          <tr key={item.uuid ?? `${item.reference}-${index}`}>
                            <td className="px-3 py-2 whitespace-nowrap">
                              {href ? (
                                <ScopedLink
                                  href={href}
                                  className="font-medium text-primary hover:underline"
                                >
                                  {reference}
                                </ScopedLink>
                              ) : (
                                <span className="font-medium">{item.reference || "—"}</span>
                              )}
                            </td>
                            <td className="px-3 py-2">{item.title || "—"}</td>
                            <td className="px-3 py-2 whitespace-nowrap">{formatDate(item.date)}</td>
                            {hasAmounts ? (
                              <td className="px-3 py-2 text-right tabular-nums">
                                {formatMoney(item.amount)}
                              </td>
                            ) : null}
                            <td className="px-3 py-2 text-right font-medium tabular-nums">
                              {formatMoney(item.commission)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
