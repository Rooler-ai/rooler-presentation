"use client";

import { useState } from "react";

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
import { cn } from "@/shared/lib/cn";
import { formatMoney } from "@/shared/lib/format";
import { formatAnalyticsPeriodLabel } from "../../hooks/use-analytics";
import { useFleetTruckPnlQuery } from "../../hooks/use-overview-pnl";
import type { TruckPnl } from "../../api/overview-pnl";
import { useEntityDrillDown } from "../../hooks/use-drill-down";
import type { AnalyticsPeriod } from "../../model/types";
import { DrillDownLink } from "../drill-down-link";
import { formatPct } from "./pnl-format";
import { ReportErrorFallback } from "../report-error-fallback";

const TOP_ROWS = 8;

const moneyCell = "text-right tabular-nums text-label-secondary";

/** Inline 6px margin bar — green/red by sign, width vs the fleet's max |margin|. */
function MarginCell({ marginPct, maxAbs }: { marginPct: number | null; maxAbs: number }) {
  if (marginPct === null) {
    return <span className="text-xs tabular-nums text-label-tertiary">—</span>;
  }
  const negative = marginPct < 0;
  const width = maxAbs > 0 ? Math.min(100, (Math.abs(marginPct) / maxAbs) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 min-w-16 flex-1 rounded-full bg-surface-secondary">
        <div
          className={cn("h-1.5 rounded-full", negative ? "bg-accent-red" : "bg-accent-green")}
          style={{ width: `${width}%` }}
        />
      </div>
      <span
        className={cn(
          "w-12 shrink-0 text-right text-xs tabular-nums",
          negative ? "text-status-red" : "text-label",
        )}
      >
        {formatPct(marginPct)}
      </span>
    </div>
  );
}

/**
 * Fleet truck P&L, ranked by profit: revenue, the expense articles the mock
 * calls out (driver pay is the FE-derived remainder — see the mapper), P&L
 * and an inline margin bar. Shows the top {@link TOP_ROWS} with a local
 * "Show all" expander.
 */
export function FleetTruckPnlTable({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useFleetTruckPnlQuery(period);
  const truckHref = useEntityDrillDown("truck");
  const [expanded, setExpanded] = useState(false);

  const trucks: TruckPnl[] = data ?? [];
  const visible = expanded ? trucks : trucks.slice(0, TOP_ROWS);
  const fleetTotal = trucks.reduce((sum, t) => sum + (t.pnl ?? 0), 0);
  const maxAbsMargin = trucks.reduce(
    (max, t) => (t.marginPct === null ? max : Math.max(max, Math.abs(t.marginPct))),
    0,
  );

  return (
    <Card className="rounded-xl">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[15px] font-semibold text-label">Fleet truck P&amp;L</h3>
          <p className="text-xs text-label-tertiary">
            Which trucks earn and which run at a loss · ranked by profit ·{" "}
            {formatAnalyticsPeriodLabel(period)}
          </p>
        </div>
        {trucks.length > 0 && (
          <p className="shrink-0 text-xs text-label-secondary">
            {trucks.length} {trucks.length === 1 ? "truck" : "trucks"} · fleet total{" "}
            <b className="font-semibold text-label">{formatMoney(fleetTotal)}</b>
          </p>
        )}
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
        ) : !trucks.length ? (
          <div className="flex h-32 items-center justify-center text-sm text-label-secondary">
            No truck activity this period.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Truck</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Fuel</TableHead>
                    <TableHead className="text-right">Tolls</TableHead>
                    <TableHead className="text-right">Maintenance</TableHead>
                    <TableHead className="text-right">Driver pay</TableHead>
                    <TableHead className="text-right">P&amp;L</TableHead>
                    <TableHead className="w-40">Margin</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((truck) => (
                    <TableRow key={truck.truckNumber}>
                      <TableCell className="font-medium text-label">
                        <DrillDownLink href={truckHref(truck.truckUuid, truck.truckNumber)}>
                          {truck.truckNumber}
                        </DrillDownLink>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-label">
                        {formatMoney(truck.gross)}
                      </TableCell>
                      <TableCell className={moneyCell}>{formatMoney(truck.fuelCost)}</TableCell>
                      <TableCell className={moneyCell}>{formatMoney(truck.tollCost)}</TableCell>
                      <TableCell className={moneyCell}>
                        {formatMoney(truck.maintenanceCost)}
                      </TableCell>
                      <TableCell className={moneyCell}>{formatMoney(truck.driverPay)}</TableCell>
                      <TableCell
                        className={cn(
                          "text-right font-semibold tabular-nums",
                          truck.pnl !== null && truck.pnl < 0 ? "text-status-red" : "text-label",
                        )}
                      >
                        {formatMoney(truck.pnl)}
                      </TableCell>
                      <TableCell>
                        <MarginCell marginPct={truck.marginPct} maxAbs={maxAbsMargin} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {trucks.length > TOP_ROWS && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="self-start text-xs font-medium text-primary hover:underline"
              >
                {expanded ? "Show top trucks only" : `Show all ${trucks.length} trucks`}
              </button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
