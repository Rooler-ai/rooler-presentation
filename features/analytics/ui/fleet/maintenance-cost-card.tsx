"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { formatMoney, formatMoneyCompact } from "@/shared/lib/format";
import { formatAnalyticsPeriodLabel } from "../../hooks/use-analytics";
import { useEntityDrillDown } from "../../hooks/use-drill-down";
import { useMaintenanceCostByTruckQuery } from "../../hooks/use-fleet-analytics";
import type { TruckMaintenanceCost } from "../../api/fleet-analytics";
import type { AnalyticsPeriod } from "../../model/types";
import { TooltipRow } from "../chart-format";
import { DrillDownLink } from "../drill-down-link";
import type { ComponentProps } from "react";

import { ChartBoundary } from "../chart-boundary";
import { ReportErrorFallback } from "../report-error-fallback";

/** Trucks charted individually; the rest fold into the table below. */
const TOP_TRUCKS = 10;

const chartConfig = {
  totalCost: { label: "Total cost", color: "var(--chart-1)" },
} satisfies ChartConfig;

/** Full cost breakdown of the hovered truck. */
function MaintenanceTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: TruckMaintenanceCost }[];
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;

  return (
    <div className="grid min-w-[13rem] gap-1.5 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <span className="font-medium text-foreground">Truck {row.truckNumber}</span>
      <TooltipRow label="Total cost" value={formatMoney(row.totalCost)} />
      <TooltipRow label="Parts" value={formatMoney(row.partsCost)} />
      <TooltipRow label="Labor" value={formatMoney(row.laborCost)} />
      <TooltipRow
        label="Avg / work order"
        value={row.avgCost === null ? "—" : formatMoney(row.avgCost)}
      />
      <div className="my-0.5 h-px bg-border/50" />
      <TooltipRow label="Work orders" value={String(row.workOrders)} />
      <TooltipRow label="Approved" value={String(row.approvedCount)} />
    </div>
  );
}

/**
 * Maintenance spend per truck, most expensive first: the fleet total in the
 * header, the top units as a horizontal bar chart (parts/labor/avg in the
 * tooltip), and the long tail as a compact table underneath.
 */
function MaintenanceCostCardContent({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useMaintenanceCostByTruckQuery(period);
  const truckHref = useEntityDrillDown("truck");

  const top = (data ?? []).slice(0, TOP_TRUCKS);
  const rest = (data ?? []).slice(TOP_TRUCKS);
  const fleetTotal = (data ?? []).reduce((sum, truck) => sum + truck.totalCost, 0);

  // One 40px lane per charted truck — the card grows with the fleet.
  const chartHeight = Math.max(200, top.length * 40 + 40);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle className="flex items-baseline justify-between gap-4">
          <span>Maintenance cost by truck</span>
          {!isPending && data?.length ? (
            <span className="font-mono tabular-nums">{formatMoney(fleetTotal)}</span>
          ) : null}
        </CardTitle>
        <CardDescription className="text-label-tertiary">
          Repair spend for {formatAnalyticsPeriodLabel(period)}; top {TOP_TRUCKS} trucks charted,
          the rest listed below
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[240px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !data?.length || fleetTotal === 0 ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-label-secondary">
            No maintenance spend this period.
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <ChartContainer
              config={chartConfig}
              className="aspect-auto w-full"
              style={{ height: chartHeight }}
            >
              <BarChart data={top} layout="vertical" margin={{ left: 12, right: 12 }}>
                <CartesianGrid horizontal={false} />
                <XAxis
                  type="number"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tickFormatter={(value: number) => formatMoneyCompact(value)}
                />
                <YAxis
                  type="category"
                  dataKey="truckNumber"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  width={90}
                  interval={0}
                />
                <ChartTooltip cursor={false} content={<MaintenanceTooltip />} />
                <Bar dataKey="totalCost" fill="var(--color-totalCost)" radius={6} maxBarSize={24} />
              </BarChart>
            </ChartContainer>
            {rest.length > 0 && (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Truck</TableHead>
                      <TableHead className="text-right">Work orders</TableHead>
                      <TableHead className="text-right">Parts</TableHead>
                      <TableHead className="text-right">Labor</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rest.map((truck) => (
                      <TableRow key={truck.truckId}>
                        <TableCell className="font-medium text-label">
                          <DrillDownLink href={truckHref(truck.truckUuid, truck.truckNumber)}>
                            {truck.truckNumber}
                          </DrillDownLink>
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-label-secondary">
                          {truck.workOrders}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-label-secondary">
                          {formatMoney(truck.partsCost)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-label-secondary">
                          {formatMoney(truck.laborCost)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums text-label">
                          {formatMoney(truck.totalCost)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function MaintenanceCostCard(
  props: ComponentProps<typeof MaintenanceCostCardContent>,
) {
  return (
    <ChartBoundary
      name="maintenance-cost-card-render"
      title="Maintenance cost by truck"
      chartClassName="h-[240px]"
    >
      <MaintenanceCostCardContent {...props} />
    </ChartBoundary>
  );
}
