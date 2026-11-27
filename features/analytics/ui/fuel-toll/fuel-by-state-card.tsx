"use client";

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
import { formatMoney } from "@/shared/lib/format";
import { useFuelByStateQuery } from "../../hooks/use-fuel-toll-analytics";
import type { AnalyticsPeriod } from "../../model/types";
import { formatGallons, formatPricePerGallon } from "../chart-format";
import { ReportErrorFallback } from "../report-error-fallback";

/** Share of period spend: "23.4%" plus a mini-bar scaled to the top state. */
function ShareCell({ pct, maxPct }: { pct: number | null; maxPct: number }) {
  if (pct === null) return <span className="text-label-tertiary">—</span>;
  return (
    <div className="flex items-center justify-end gap-2">
      <span className="tabular-nums text-label-secondary">{pct.toFixed(1)}%</span>
      <div className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full"
          style={{
            width: `${maxPct > 0 ? Math.min(100, (pct / maxPct) * 100) : 0}%`,
            background: "var(--chart-1)",
          }}
        />
      </div>
    </div>
  );
}

/**
 * Fuel purchases grouped by state: spend, gallons, effective price and the
 * share of the period's total — one row per state, largest spend first.
 */
export function FuelByStateCard({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useFuelByStateQuery(period);

  const maxPct = Math.max(0, ...(data ?? []).map((row) => row.sharePct ?? 0));

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Fuel by state</CardTitle>
        <p className="text-xs text-label-tertiary">
          Where we fuel and at what price; raw material for IFTA.
        </p>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !data?.length ? (
          <div className="flex h-32 items-center justify-center text-sm text-label-secondary">
            No fuel purchases this period.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>State</TableHead>
                  <TableHead className="text-right">Fuel spend</TableHead>
                  <TableHead className="text-right">Gallons</TableHead>
                  <TableHead className="text-right">Price / gal</TableHead>
                  <TableHead className="text-right">Share</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((row) => (
                  <TableRow key={row.state}>
                    <TableCell className="font-medium text-label">
                      {row.stateName}
                      {row.stateName !== row.state && (
                        <span className="ml-1.5 text-label-tertiary">{row.state}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-label">
                      {formatMoney(row.amount)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {formatGallons(row.gallons)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {formatPricePerGallon(row.pricePerGallon)}
                    </TableCell>
                    <TableCell className="text-right">
                      <ShareCell pct={row.sharePct} maxPct={maxPct} />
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
