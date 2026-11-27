"use client";

import { useId, useState } from "react";

import { Card, CardContent, CardHeader } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { IconChevronDown } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatMiles, formatMoney } from "@/shared/lib/format";
import { useTruckPeriodComparisonQuery } from "../../hooks/use-overview-pnl";
import type { TruckComparisonPeriod } from "../../api/overview-pnl";
import type { AnalyticsPeriod } from "../../model/types";
import { formatInt } from "./pnl-format";
import { ReportErrorFallback } from "../report-error-fallback";

const inProgressPill =
  "ml-1.5 inline-flex items-center rounded-full border border-accent-orange px-2 py-px text-[11px] font-medium text-accent-orange";

/** FE-derived RPM per bucket; null when the bucket ran no miles. */
const periodRpm = (p: TruckComparisonPeriod): string =>
  p.totalMiles > 0 ? formatMoney(p.grossRevenue / p.totalMiles) : "—";

/**
 * Compact pay-period comparison (pickup-date basis, whole payroll periods),
 * collapsed behind a chevron by default. The accruing bucket wears an
 * "in progress" badge instead of dimming — its figures are real, just not
 * final.
 */
export function TruckPeriodComparisonCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useTruckPeriodComparisonQuery(period);
  const [open, setOpen] = useState(false);
  const bodyId = useId();

  const periods = data?.periods ?? [];
  const rangeCaption =
    data && data.effectiveStart && data.effectiveEnd
      ? `${formatDate(data.effectiveStart)} – ${formatDate(data.effectiveEnd)} · ${
          data.periodCount
        } ${data.periodCount === 1 ? "period" : "periods"} · pickup basis`
      : "Same P&L cut per settlement period";

  return (
    <Card className="rounded-xl">
      <CardHeader className="space-y-0">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={bodyId}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <span className="flex flex-col gap-0.5">
            <span className="text-[15px] font-semibold text-label">Pay-period comparison</span>
            <span className="text-xs text-label-tertiary">{rangeCaption}</span>
          </span>
          <IconChevronDown
            className={cn(
              "size-5 shrink-0 text-label-secondary transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
      </CardHeader>
      {open && (
        <CardContent id={bodyId}>
          {isPending ? (
            <div className="flex flex-col gap-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : isError && data === undefined ? (
            <ReportErrorFallback error={error} onRetry={() => void refetch()} />
          ) : !periods.length ? (
            <div className="flex h-24 items-center justify-center text-sm text-label-secondary">
              No pay-period data for this range.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Period</TableHead>
                    <TableHead className="text-right">Trips</TableHead>
                    <TableHead className="text-right">Miles</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Expenses</TableHead>
                    <TableHead className="text-right">P&amp;L</TableHead>
                    <TableHead className="text-right">RPM</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {periods.map((p) => (
                    <TableRow key={p.periodStart ?? p.periodLabel}>
                      <TableCell className="whitespace-nowrap">
                        <span className="font-medium text-label">
                          {formatDate(p.periodStart)} – {formatDate(p.periodEnd)}
                        </span>
                        {!p.isComplete && <span className={inProgressPill}>in progress</span>}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-label-secondary">
                        {formatInt(p.trips)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-label-secondary">
                        {formatMiles(p.totalMiles)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-label">
                        {formatMoney(p.grossRevenue)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-label-secondary">
                        {formatMoney(p.allExpenses)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right font-semibold tabular-nums",
                          p.profit < 0 ? "text-status-red" : "text-label",
                        )}
                      >
                        {formatMoney(p.profit)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-label-secondary">
                        {periodRpm(p)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
