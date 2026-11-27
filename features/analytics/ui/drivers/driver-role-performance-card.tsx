"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { formatMiles, formatMoney, formatMoneyCompact } from "@/shared/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  type ChartConfig,
} from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatAnalyticsPeriodLabel } from "../../hooks/use-analytics";
import { useDriverRolePerformanceQuery } from "../../hooks/use-drivers-analytics";
import type { DriverRolePerformance } from "../../api/drivers-analytics";
import type { AnalyticsPeriod } from "../../model/types";
import { TooltipRow } from "../chart-format";
import type { ComponentProps } from "react";

import { ChartBoundary } from "../chart-boundary";
import { ReportErrorFallback } from "../report-error-fallback";

/**
 * The two figures that answer the card's question per driver hired: what a
 * driver of this contract type grosses vs what actually stays as profit.
 */
const chartConfig = {
  avgGrossPerDriver: { label: "Gross / driver", color: "var(--chart-2)" },
  avgProfitPerDriver: { label: "Profit / driver", color: "var(--chart-1)" },
} satisfies ChartConfig;

/** null = not measured → "—", never a fake $0 / 0%. */
const moneyOrDash = (value: number | null): string => (value === null ? "—" : formatMoney(value));
const pctOrDash = (value: number | null): string => (value === null ? "—" : `${value.toFixed(1)}%`);

/** The full per-role economics, folded into the hover card. */
function RoleTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: DriverRolePerformance }[];
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;

  return (
    <div className="grid min-w-[13rem] gap-1.5 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <span className="font-medium text-foreground">{row.label}</span>
      <TooltipRow label="Drivers" value={row.drivers === null ? "—" : String(row.drivers)} />
      <TooltipRow label="Trips" value={row.trips === null ? "—" : String(row.trips)} />
      <TooltipRow label="Gross" value={moneyOrDash(row.gross)} />
      <TooltipRow label="Expenses" value={moneyOrDash(row.totalExpenses)} />
      <TooltipRow label="P&L" value={moneyOrDash(row.pnl)} />
      <TooltipRow label="Margin" value={pctOrDash(row.marginPct)} />
      <div className="my-0.5 h-px bg-border/50" />
      <TooltipRow
        label="Miles"
        value={row.totalMiles === null ? "—" : formatMiles(row.totalMiles)}
      />
      <TooltipRow label="RPM" value={moneyOrDash(row.rpm)} />
      <TooltipRow label="Gross / driver" value={moneyOrDash(row.avgGrossPerDriver)} />
      <TooltipRow label="Profit / driver" value={moneyOrDash(row.avgProfitPerDriver)} />
    </div>
  );
}

/**
 * Contract-type comparison (company CPM / company % / lease / owner-operator):
 * one horizontal lane per hiring model, gross-per-driver next to
 * profit-per-driver, ranked by profit per driver. Nulls stay null in the data
 * so an unmeasured model simply draws no bar instead of a fake $0.
 */
function DriverRolePerformanceCardContent({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useDriverRolePerformanceQuery(period);

  // Two bars per lane — give each role a roomier row than a single-bar chart.
  const chartHeight = Math.max(240, (data?.length ?? 0) * 64 + 60);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Contract-type performance</CardTitle>
        <p className="text-sm text-label-tertiary">
          Which hiring model actually earns · {formatAnalyticsPeriodLabel(period)}
        </p>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[240px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !data?.length ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-label-secondary">
            No driver activity this period.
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
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                width={120}
                interval={0}
              />
              <ChartTooltip cursor={false} content={<RoleTooltip />} />
              <Bar
                dataKey="avgGrossPerDriver"
                fill="var(--color-avgGrossPerDriver)"
                radius={[0, 6, 6, 0]}
                maxBarSize={18}
              />
              <Bar
                dataKey="avgProfitPerDriver"
                fill="var(--color-avgProfitPerDriver)"
                radius={[0, 6, 6, 0]}
                maxBarSize={18}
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
export default function DriverRolePerformanceCard(
  props: ComponentProps<typeof DriverRolePerformanceCardContent>,
) {
  return (
    <ChartBoundary
      name="driver-role-performance-card-render"
      title="Contract-type performance"
      chartClassName="h-[240px]"
    >
      <DriverRolePerformanceCardContent {...props} />
    </ChartBoundary>
  );
}
