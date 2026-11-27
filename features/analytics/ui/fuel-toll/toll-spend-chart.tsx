"use client";

import { format } from "date-fns";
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
import { formatMoney, formatMoneyCompact, parseIsoDate } from "@/shared/lib/format";
import { formatAnalyticsPeriodLabel } from "../../hooks/use-analytics";
import { useTollSpendSeriesQuery } from "../../hooks/use-fuel-toll-analytics";
import type { TollSpendPoint } from "../../api/fuel-toll-analytics";
import type { AnalyticsPeriod } from "../../model/types";
import {
  clipFuturePoints,
  isMonthlyBuckets,
  periodTickPattern,
  tooltipDatePattern,
} from "../chart-format";
import type { ComponentProps } from "react";

import { ChartBoundary } from "../chart-boundary";
import { ReportErrorFallback } from "../report-error-fallback";

const chartConfig = {
  amount: { label: "Toll spend", color: "var(--chart-2)" },
} satisfies ChartConfig;

/** Spend plus the crossing count, folded into the hover card. */
function TollTooltip({
  active,
  payload,
  datePattern,
}: {
  active?: boolean;
  payload?: { payload?: TollSpendPoint }[];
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
      <div className="flex w-full items-center justify-between gap-6">
        <span className="text-muted-foreground">Toll spend</span>
        <span className="font-mono font-medium tabular-nums text-foreground">
          {formatMoney(point.amount)}
        </span>
      </div>
      <div className="flex w-full items-center justify-between gap-6">
        <span className="text-muted-foreground">Transactions</span>
        <span className="font-mono font-medium tabular-nums text-foreground">
          {point.transactions}
        </span>
      </div>
    </div>
  );
}

/** Company toll spend across the period, one bar per day (or month). */
function TollSpendChartContent({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useTollSpendSeriesQuery(period);

  const monthly = isMonthlyBuckets(period);
  const pattern = periodTickPattern(period);
  const datePattern = tooltipDatePattern(period);
  const points = clipFuturePoints(data ?? [], (p) => p.date).map((point) => {
    const day = parseIsoDate(point.date);
    return { ...point, tick: day ? format(day, pattern) : point.date };
  });
  const hasData = points.some((point) => point.amount !== 0 || point.transactions !== 0);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>{monthly ? "Toll spend by month" : "Toll spend by day"}</CardTitle>
        <CardDescription>{formatAnalyticsPeriodLabel(period)}</CardDescription>
        <p className="text-xs text-label-tertiary">
          Toll charges across the transponders and plates of the selected companies.
        </p>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[260px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !hasData ? (
          <div className="flex h-[260px] items-center justify-center text-sm text-label-secondary">
            No toll charges this period.
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[260px] w-full aspect-auto">
            <BarChart data={points} margin={{ left: 12, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="tick"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={16}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                width={52}
                tickFormatter={(value: number) => formatMoneyCompact(value)}
              />
              <ChartTooltip cursor={false} content={<TollTooltip datePattern={datePattern} />} />
              <Bar
                dataKey="amount"
                fill="var(--color-amount)"
                radius={[4, 4, 0, 0]}
                maxBarSize={32}
              />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function TollSpendChart(props: ComponentProps<typeof TollSpendChartContent>) {
  return (
    <ChartBoundary
      name="toll-spend-chart-render"
      title="Toll spend by day"
      chartClassName="h-[260px]"
    >
      <TollSpendChartContent {...props} />
    </ChartBoundary>
  );
}
