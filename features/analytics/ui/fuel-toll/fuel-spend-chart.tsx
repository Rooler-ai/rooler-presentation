"use client";

import { format } from "date-fns";
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";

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
import { formatMoney, formatMoneyCompact, parseIsoDate } from "@/shared/lib/format";
import { formatAnalyticsPeriodLabel } from "../../hooks/use-analytics";
import { useFuelSpendSeriesQuery } from "../../hooks/use-fuel-toll-analytics";
import type { FuelSpendPoint } from "../../api/fuel-toll-analytics";
import type { AnalyticsPeriod } from "../../model/types";
import {
  clipFuturePoints,
  formatGallons,
  formatPricePerGallon,
  isMonthlyBuckets,
  periodTickPattern,
  tooltipDatePattern,
  TooltipRow,
} from "../chart-format";
import type { ComponentProps } from "react";

import { ChartBoundary } from "../chart-boundary";
import { ReportErrorFallback } from "../report-error-fallback";

const chartConfig = {
  amount: { label: "Fuel spend", color: "var(--chart-1)" },
  pricePerGallon: { label: "Price / gal", color: "var(--chart-2)" },
} satisfies ChartConfig;

/** Spend, gallons and the effective pump price, folded into the hover card. */
function FuelTooltip({
  active,
  payload,
  datePattern,
}: {
  active?: boolean;
  payload?: { payload?: FuelSpendPoint }[];
  datePattern: string;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  const day = parseIsoDate(point.date);

  return (
    <div className="grid min-w-[11rem] gap-1.5 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <span className="font-medium text-foreground">
        {day ? format(day, datePattern) : point.date}
      </span>
      <TooltipRow label="Fuel spend" value={formatMoney(point.amount)} />
      <TooltipRow label="Gallons" value={formatGallons(point.gallons)} />
      <TooltipRow label="Price / gal" value={formatPricePerGallon(point.pricePerGallon)} />
    </div>
  );
}

/**
 * Company fuel spend across the period: bars for dollars (left axis), a line
 * for the effective price per gallon (right axis). Buckets with no purchases
 * keep a `null` price — the line breaks instead of dipping to $0.
 */
function FuelSpendChartContent({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useFuelSpendSeriesQuery(period);

  const monthly = isMonthlyBuckets(period);
  const pattern = periodTickPattern(period);
  const datePattern = tooltipDatePattern(period);
  const points = clipFuturePoints(data ?? [], (p) => p.date).map((point) => {
    const day = parseIsoDate(point.date);
    return { ...point, tick: day ? format(day, pattern) : point.date };
  });
  const hasData = points.some((point) => point.amount !== 0 || point.gallons !== 0);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>{monthly ? "Fuel spend by month" : "Fuel spend by day"}</CardTitle>
        <CardDescription>{formatAnalyticsPeriodLabel(period)}</CardDescription>
        <p className="text-xs text-label-tertiary">
          Fuel purchases across the selected companies, with the effective (post-discount) price per
          gallon.
        </p>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[260px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !hasData ? (
          <div className="flex h-[260px] items-center justify-center text-sm text-label-secondary">
            No fuel purchases this period.
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[260px] w-full aspect-auto">
            <ComposedChart data={points} margin={{ left: 12, right: 12 }}>
              {/* recharts 3: the grid follows axis id 0 unless told otherwise, and this
                  chart's axes are named — without the id it draws only its frame. */}
              <CartesianGrid vertical={false} yAxisId="amount" />
              <XAxis
                dataKey="tick"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={16}
              />
              <YAxis
                yAxisId="amount"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                width={52}
                tickFormatter={(value: number) => formatMoneyCompact(value)}
              />
              <YAxis
                yAxisId="ppg"
                orientation="right"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                width={52}
                domain={["auto", "auto"]}
                tickFormatter={(value: number) => `$${value.toFixed(2)}`}
              />
              <ChartTooltip cursor={false} content={<FuelTooltip datePattern={datePattern} />} />
              <Bar
                yAxisId="amount"
                dataKey="amount"
                fill="var(--color-amount)"
                radius={[4, 4, 0, 0]}
                maxBarSize={32}
              />
              <Line
                yAxisId="ppg"
                dataKey="pricePerGallon"
                type="monotone"
                stroke="var(--color-pricePerGallon)"
                strokeWidth={2}
                dot={false}
                connectNulls={false}
              />
              <ChartLegend content={<ChartLegendContent />} />
            </ComposedChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function FuelSpendChart(props: ComponentProps<typeof FuelSpendChartContent>) {
  return (
    <ChartBoundary
      name="fuel-spend-chart-render"
      title="Fuel spend by day"
      chartClassName="h-[260px]"
    >
      <FuelSpendChartContent {...props} />
    </ChartBoundary>
  );
}
