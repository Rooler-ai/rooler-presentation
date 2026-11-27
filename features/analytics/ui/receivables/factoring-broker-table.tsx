"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { formatMoney } from "@/shared/lib/format";
import { formatAnalyticsPeriodLabel } from "../../hooks/use-analytics";
import { useFactoringByBrokerQuery } from "../../hooks/use-receivables-factoring";
import type { AnalyticsPeriod } from "../../model/types";
import { ReportErrorFallback } from "../report-error-fallback";

/** Effective rate is a percentage — null means "not measured", shown as "—". */
const formatRate = (pct: number | null): string => (pct === null ? "—" : `${pct.toFixed(2)}%`);

/**
 * Factoring economics per customer: what was invoiced, what the factor
 * advanced, what it charged, and what it still holds back.
 */
export function FactoringBrokerTable({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useFactoringByBrokerQuery(period);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Factoring by customer</CardTitle>
        <CardDescription className="text-label-tertiary">
          is factoring this customer worth it · {formatAnalyticsPeriodLabel(period)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !data?.length ? (
          <div className="flex h-[160px] items-center justify-center text-sm text-label-secondary">
            No factored invoices this period.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Invoices</TableHead>
                  <TableHead className="text-right">Invoiced</TableHead>
                  <TableHead className="text-right">Advance</TableHead>
                  <TableHead className="text-right">Fee</TableHead>
                  <TableHead className="text-right">Reserve</TableHead>
                  <TableHead className="text-right">Outstanding</TableHead>
                  <TableHead className="text-right">Effective rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((row) => (
                  <TableRow key={row.brokerId}>
                    <TableCell className="font-medium text-label">{row.name}</TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {row.invoices}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-label">
                      {formatMoney(row.invoicedAmount)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-label-secondary">
                      {formatMoney(row.advanceAmount)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-label-secondary">
                      {formatMoney(row.factoringFee)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-label-secondary">
                      {formatMoney(row.reserveAmount)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-label-secondary">
                      {formatMoney(row.reserveOutstanding)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-label">
                      {formatRate(row.effectiveFeePct)}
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
