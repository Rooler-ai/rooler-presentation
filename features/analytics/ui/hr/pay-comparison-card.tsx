"use client";

import { cn } from "@/shared/lib/cn";
import { formatMoney } from "@/shared/lib/format";
import { HintedLabel, useShowCompanyColumn } from "@/shared/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";

import type { PayRateAverages, PayRateType } from "../../api/driver-pay-comparison";
import { useDriverPayComparisonQuery } from "../../hooks/use-hr-analytics";
import { analyticsReportErrorMessage } from "../../lib/report-error";
import type { AnalyticsPeriod } from "../../model/types";
import { ByCompanyTable, type ByCompanyColumn } from "../by-company-table";

const RATE_LABEL: Record<PayRateType, string> = {
  cpm: "CPM",
  percentage: "% of gross",
};

/** Dollars per mile carry a fourth decimal in settlements; "—" when undivisible. */
const formatCpmRate = (rate: number | null): string =>
  rate === null ? "—" : `$${rate.toFixed(4)}`;

/** Percentage-of-gross comes back as 68.4, not 0.684 — no scaling, one decimal. */
const formatPercentRate = (rate: number | null): string =>
  rate === null ? "—" : `${rate.toFixed(1)}%`;

const formatMoneyOrDash = (value: number | null): string =>
  value === null ? "—" : formatMoney(value);

/** Each company's own baselines — the rates its drivers are simulated at. */
const RATES_BY_COMPANY_COLUMNS: ByCompanyColumn<PayRateAverages>[] = [
  { id: "cpm", header: "CPM rate", cell: (f) => formatCpmRate(f.avgRealizedCpmRate) },
  {
    id: "percentage",
    header: "Percentage rate",
    cell: (f) => formatPercentRate(f.avgRealizedPercentageRate),
  },
];

/**
 * What each driver actually earned this period, beside what the same work would
 * have paid under the other pay structure at their company's own realized
 * rates. Over several companies the two baselines span the selection and the
 * per-company rates the simulation uses are listed under them.
 */
export function PayComparisonCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useDriverPayComparisonQuery(period);
  const severalCompanies = useShowCompanyColumn();

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>CPM vs. percentage pay</CardTitle>
        <HintedLabel hint="Pay periods, not calendar activity — the range is matched against each payroll run's own period. Simulated pay uses the realized average of the driver's own company for the other rate type, so it reflects what that company actually pays, not a rate anyone typed in.">
          Scoped to payroll runs
        </HintedLabel>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {isPending ? (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : isError ? (
          <CompactErrorFallback
            message={analyticsReportErrorMessage(error)}
            onRetry={() => void refetch()}
            className="items-start [&>span]:overflow-visible [&>span]:whitespace-normal"
          />
        ) : (
          <>
            {/* These two ALWAYS span the selected companies — never the average
                of the rows below, even once this card grows driver/rate filters. */}
            <div className="grid grid-cols-2 gap-3">
              <Baseline
                label={severalCompanies ? "CPM rate (selected companies)" : "Company CPM rate"}
                value={formatCpmRate(data?.avgRealizedCpmRate ?? null)}
              />
              <Baseline
                label={
                  severalCompanies
                    ? "Percentage rate (selected companies)"
                    : "Company percentage rate"
                }
                value={formatPercentRate(data?.avgRealizedPercentageRate ?? null)}
              />
            </div>
            <ByCompanyTable rows={data?.byCompany} columns={RATES_BY_COMPANY_COLUMNS} />

            {!data?.rows.length ? (
              <p className="text-sm text-label-secondary">
                No driver pay lines were settled in this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Driver</TableHead>
                      <TableHead>Paid as</TableHead>
                      <TableHead className="text-right">Actual pay</TableHead>
                      <TableHead className="text-right">Effective rate</TableHead>
                      <TableHead className="text-right">If {""}paid other way</TableHead>
                      <TableHead className="text-right">Difference</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.rows.map((row) => (
                      /* Keyed by driver+rate: a contract that changed mid-period
                         gives the same driver one row per type they were paid
                         under, and that is the truth, not a duplicate. */
                      <TableRow key={row.rowId}>
                        <TableCell className="font-medium text-label">{row.name}</TableCell>
                        <TableCell className="text-label-secondary">
                          {RATE_LABEL[row.actualRateType]}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-label">
                          {formatMoney(row.actualPay)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-label-secondary">
                          {row.actualRateType === "cpm"
                            ? formatCpmRate(row.actualEffectiveRate)
                            : formatPercentRate(row.actualEffectiveRate)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-label-secondary">
                          {formatMoneyOrDash(row.simulatedPay)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-mono tabular-nums",
                            row.difference === null
                              ? "text-label-tertiary"
                              : row.difference > 0
                                ? "text-accent-red"
                                : "text-label",
                          )}
                        >
                          {row.difference === null
                            ? "—"
                            : `${row.difference > 0 ? "+" : ""}${formatMoney(row.difference)}`}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * One of the baselines across the selected companies. Null means they had no
 * pay lines of that type this period, so there is nothing to divide by — and
 * therefore no simulation for the other side either.
 */
function Baseline({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border border-line bg-surface-secondary p-3">
      <span className="text-xs font-medium text-label-tertiary">{label}</span>
      <span className="font-mono text-lg font-semibold tabular-nums text-label">{value}</span>
    </div>
  );
}
