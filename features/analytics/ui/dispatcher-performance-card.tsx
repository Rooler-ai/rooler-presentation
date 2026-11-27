"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  type ChartConfig,
} from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatMiles, formatMoney, formatMoneyCompact } from "@/shared/lib/format";
import { formatAnalyticsPeriodLabel, useDispatcherPerformanceQuery } from "../hooks/use-analytics";
import type { AnalyticsPeriod, DispatcherPerformance } from "../model/types";
import { TooltipRow } from "./chart-format";
import type { ComponentProps } from "react";

import { ChartBoundary } from "./chart-boundary";
import { ReportErrorFallback } from "./report-error-fallback";

/**
 * One column per dispatcher: the segments stack to the gross — what went to
 * drivers plus what the company kept.
 */
const chartConfig = {
  driverPay: { label: "Driver pay", color: "var(--chart-2)" },
  net: { label: "Net", color: "var(--chart-1)" },
} satisfies ChartConfig;

/** The full comparison table's detail, folded into the hover card. */
function DispatcherTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: DispatcherPerformance }[];
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;

  return (
    <div className="grid min-w-[13rem] gap-1.5 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <div className="flex items-baseline justify-between gap-4">
        <span className="font-medium text-foreground">{row.name}</span>
        {row.employmentStatus && row.employmentStatus !== "active" ? (
          <span className="text-muted-foreground">{row.employmentStatus}</span>
        ) : null}
      </div>
      <TooltipRow label="Gross" value={formatMoney(row.grossTotal)} />
      <TooltipRow label="Driver pay" value={formatMoney(row.driverPay)} />
      {/* null = not reported (BAC-331) — "—", never "0%". */}
      <TooltipRow
        label="Net"
        value={`${formatMoney(row.net)} (${row.netPct === null ? "—" : `${row.netPct.toFixed(1)}%`})`}
      />
      <div className="my-0.5 h-px bg-border/50" />
      <TooltipRow label="Loads" value={String(row.loads)} />
      <TooltipRow label="Drivers" value={String(row.drivers)} />
      <TooltipRow label="Miles" value={formatMiles(row.miles)} />
      <TooltipRow label="RPM" value={formatMoney(row.rpm)} />
      {/* null = not measured (BAC-331) — "—", never "0%". */}
      <TooltipRow
        label="Utilization"
        value={row.utilizationPct === null ? "—" : `${row.utilizationPct.toFixed(0)}%`}
      />
      <TooltipRow label="Gross / driver / wk" value={formatMoney(row.avgGrossPerDriverWeek)} />
    </div>
  );
}

/**
 * Dispatcher-vs-dispatcher comparison, ranked by gross: one stacked
 * HORIZONTAL bar per dispatcher (driver pay + net = gross), every table
 * metric in the tooltip. Horizontal so long name lists grow downward instead
 * of squeezing the bars, and thin net segments keep readable length.
 */
function DispatcherPerformanceCardContent({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useDispatcherPerformanceQuery(period);

  // One 40px lane per dispatcher — the card grows with the roster.
  const chartHeight = Math.max(280, (data?.length ?? 0) * 40 + 60);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Dispatcher performance</CardTitle>
        <CardDescription>{formatAnalyticsPeriodLabel(period)}</CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[280px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !data?.length ? (
          <div className="flex h-[280px] items-center justify-center text-sm text-label-secondary">
            No dispatcher activity this period.
          </div>
        ) : (
          <ChartContainer
            config={chartConfig}
            className="aspect-auto w-full"
            style={{ height: chartHeight }}
          >
            <BarChart data={data} layout="vertical" margin={{ left: 12, right: 12 }}>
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
                dataKey="name"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                width={140}
                interval={0}
              />
              <ChartTooltip cursor={false} content={<DispatcherTooltip />} />
              <Bar
                dataKey="driverPay"
                stackId="gross"
                fill="var(--color-driverPay)"
                radius={[6, 0, 0, 6]}
                maxBarSize={24}
              />
              <Bar
                dataKey="net"
                stackId="gross"
                fill="var(--color-net)"
                radius={[0, 6, 6, 0]}
                maxBarSize={24}
              />
              <ChartLegend content={<ChartLegendContent />} />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function DispatcherPerformanceCard(
  props: ComponentProps<typeof DispatcherPerformanceCardContent>,
) {
  return (
    <ChartBoundary
      name="dispatcher-performance-card-render"
      title="Dispatcher performance"
      chartClassName="h-[280px]"
    >
      <DispatcherPerformanceCardContent {...props} />
    </ChartBoundary>
  );
}
