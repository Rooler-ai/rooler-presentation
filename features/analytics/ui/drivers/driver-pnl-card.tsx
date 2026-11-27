"use client";

import { cn } from "@/shared/lib/cn";
import { formatMiles, formatMoney } from "@/shared/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { formatAnalyticsPeriodLabel } from "../../hooks/use-analytics";
import { useDriverPnlSummaryQuery } from "../../hooks/use-drivers-analytics";
import { useEntityDrillDown } from "../../hooks/use-drill-down";
import type { AnalyticsPeriod } from "../../model/types";
import { DrillDownLink } from "../drill-down-link";
import { ReportErrorFallback } from "../report-error-fallback";

/** null = not measured → "—"; NEVER a fake 0%. */
const formatPct = (value: number | null): string => (value === null ? "—" : `${value.toFixed(1)}%`);

/** Right-aligned money cell; losses go red, missing data stays a neutral dash. */
function MoneyCell({
  value,
  negativeRed = false,
}: {
  value: number | null;
  negativeRed?: boolean;
}) {
  return (
    <TableCell
      className={cn(
        "text-right font-mono tabular-nums text-label",
        negativeRed && value !== null && value < 0 && "text-destructive",
      )}
    >
      {formatMoney(value)}
    </TableCell>
  );
}

/**
 * Per-driver P&L, ranked by profit: what each driver grossed, what they cost
 * (salary, deductions, other expenses) and what was left. The roster can be
 * long — the table scrolls inside the card under a sticky header.
 */
export function DriverPnlCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useDriverPnlSummaryQuery(period);
  const driverHref = useEntityDrillDown("driver");

  return (
    <Card className="rounded-xl">
      <CardHeader>
        <CardTitle>Driver P&amp;L</CardTitle>
        <p className="text-sm text-label-tertiary">
          Revenue, cost and profit per driver, ranked by profit ·{" "}
          {formatAnalyticsPeriodLabel(period)}
        </p>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !data?.length ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-label-secondary">
            No driver activity this period.
          </div>
        ) : (
          <div className="max-h-[480px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-surface">
                <TableRow>
                  <TableHead>Driver</TableHead>
                  <TableHead>Contract</TableHead>
                  <TableHead className="text-right">Days</TableHead>
                  <TableHead className="text-right">Gross</TableHead>
                  <TableHead className="text-right">Miles</TableHead>
                  <TableHead className="text-right">RPM</TableHead>
                  <TableHead className="text-right">Salary</TableHead>
                  <TableHead className="text-right">Deductions</TableHead>
                  <TableHead className="text-right">Expenses</TableHead>
                  <TableHead className="text-right">P&amp;L</TableHead>
                  <TableHead className="text-right">Margin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((driver) => (
                  <TableRow key={driver.driverId}>
                    <TableCell className="font-medium text-label">
                      <DrillDownLink href={driverHref(driver.driverUuid, driver.name)}>
                        {driver.name}
                      </DrillDownLink>
                      {driver.truckNumber ? (
                        <span className="ml-1.5 text-label-tertiary">#{driver.truckNumber}</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-label-secondary">
                      {driver.contractType ?? "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {driver.days ?? "—"}
                    </TableCell>
                    <MoneyCell value={driver.gross} />
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {formatMiles(driver.miles)}
                    </TableCell>
                    <MoneyCell value={driver.rpm} />
                    <MoneyCell value={driver.salary} />
                    <MoneyCell value={driver.totalDeductions} />
                    <MoneyCell value={driver.totalExpenses} />
                    <MoneyCell value={driver.pnl} negativeRed />
                    <TableCell
                      className={cn(
                        "text-right tabular-nums text-label-secondary",
                        driver.marginPct !== null && driver.marginPct < 0 && "text-destructive",
                      )}
                    >
                      {formatPct(driver.marginPct)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
