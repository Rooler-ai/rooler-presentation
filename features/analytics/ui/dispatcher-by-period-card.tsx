"use client";

import { formatDate, formatMoney, formatMoneyCompact } from "@/shared/lib/format";
import { DispatcherPageLink } from "@/shared/ui";
import { Card, CardContent, CardHeader } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { cn } from "@/shared/lib/cn";
import { useDispatcherByPeriodQuery } from "../hooks/use-dispatch-by-period";
import type { AnalyticsPeriod } from "../model/types";
import { ReportErrorFallback } from "./report-error-fallback";

/**
 * Dispatcher gross pivoted by pay period (BAC-331 §2,
 * `dispatcher-performance-by-period`): the comparison card above shows the
 * period average, this one shows the week-to-week movement. The still-running
 * period's column is muted and flagged "open".
 */
export function DispatcherByPeriodCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useDispatcherByPeriodQuery(period);
  const columns = data?.columns ?? [];
  const rows = data?.rows ?? [];

  const subtitle =
    data?.effectiveStart && data.effectiveEnd
      ? `${formatDate(data.effectiveStart)} – ${formatDate(data.effectiveEnd)}${
          data.periodCount ? ` · ${data.periodCount} periods` : ""
        }`
      : "Gross per dispatcher per pay period";

  return (
    <Card className="rounded-xl">
      <CardHeader className="flex flex-col gap-0.5 space-y-0">
        <h3 className="text-[15px] font-semibold text-label">Dispatchers by pay period</h3>
        <p className="text-xs text-label-tertiary">{subtitle}</p>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[200px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : rows.length === 0 ? (
          <div className="flex h-[200px] items-center justify-center text-sm text-label-secondary">
            No dispatcher activity in this window.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="px-3 py-2 text-left text-xs font-medium text-label-tertiary">
                    Dispatcher
                  </th>
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      className={cn(
                        "px-3 py-2 text-right text-xs font-medium whitespace-nowrap",
                        column.isComplete ? "text-label-tertiary" : "text-label-quaternary",
                      )}
                    >
                      {column.label}
                      {column.isComplete ? "" : " · open"}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-right text-xs font-medium text-label-tertiary">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.dispatcherUuid ?? row.dispatcher}
                    className="border-b border-surface-tertiary last:border-0"
                  >
                    <td className="px-3 py-2 font-medium text-label whitespace-nowrap">
                      {/* Plain text for a team / unassigned row (no uuid). */}
                      <DispatcherPageLink
                        dispatcherUuid={row.dispatcherUuid}
                        name={row.dispatcher}
                      />
                    </td>
                    {columns.map((column) => {
                      const gross = row.grossByPeriod[column.key];
                      return (
                        <td
                          key={column.key}
                          className={cn(
                            "px-3 py-2 text-right tabular-nums",
                            column.isComplete ? "text-label-secondary" : "text-label-quaternary",
                          )}
                        >
                          {gross === undefined ? "—" : formatMoneyCompact(gross)}
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 text-right font-semibold text-label tabular-nums">
                      {formatMoney(row.totalGross)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
