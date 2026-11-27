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
import type { ReserveBreakdownRow } from "../../api/reserve-analytics";
import { useEntityDrillDown, type DrillDownKind } from "../../hooks/use-drill-down";
import { DrillDownLink } from "../drill-down-link";
import { ReportErrorFallback } from "../report-error-fallback";

/**
 * Reserve breakdown table — one row per driver or dispatcher, ranked by the
 * margin kept. `reservePct` is a share, not money: null means "not reported"
 * and renders as "—", never as 0 (BAC-331).
 */
export function ReserveBreakdownCard({
  title,
  subtitle,
  entityLabel,
  drillDown,
  rows,
  isPending,
  isError = false,
  error,
  onRetry,
}: {
  title: string;
  subtitle: string;
  /** First column's header — "Driver" / "Dispatcher". */
  entityLabel: string;
  /** Which list a row's name opens, narrowed to it; omit for rows that lead nowhere. */
  drillDown?: DrillDownKind;
  rows: ReserveBreakdownRow[] | undefined;
  isPending: boolean;
  /** The rows' query failed: the card says so instead of "No reserve activity". */
  isError?: boolean;
  error?: unknown;
  onRetry?: () => void;
}) {
  // Hooks run unconditionally; a card without a target just never asks for a link.
  const rowHref = useEntityDrillDown(drillDown ?? "driver");
  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription className="text-label-tertiary">{subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex flex-col gap-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        ) : isError && rows === undefined && onRetry ? (
          <ReportErrorFallback error={error} onRetry={onRetry} />
        ) : !rows?.length ? (
          <div className="flex h-40 items-center justify-center text-sm text-label-secondary">
            No reserve activity this period.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{entityLabel}</TableHead>
                  <TableHead className="text-right">Loads</TableHead>
                  <TableHead className="text-right">Broker pay</TableHead>
                  <TableHead className="text-right">Driver pay</TableHead>
                  <TableHead className="text-right">Reserve</TableHead>
                  <TableHead className="text-right">%</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium text-label">
                      <DrillDownLink href={drillDown ? rowHref(row.uuid, row.name) : null}>
                        {row.name}
                      </DrillDownLink>
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {row.loads}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-label-secondary">
                      {formatMoney(row.brokerPay)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-label-secondary">
                      {formatMoney(row.driverPay)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-label">
                      {formatMoney(row.reserve)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-label-secondary">
                      {row.reservePct === null ? "—" : `${row.reservePct.toFixed(1)}%`}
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
