"use client";

import { format } from "date-fns";
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconTrendUp01 } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";
import { formatMoney, parseIsoDate } from "@/shared/lib/format";
import {
  formatAnalyticsPeriodLabel,
  periodTrendCaption,
  usePeriodKpisQuery,
  useRevenueSeriesQuery,
} from "../hooks/use-analytics";
import type { AnalyticsPeriod } from "../model/types";
import { clipFuturePoints, isMonthlyBuckets, periodTickPattern } from "./chart-format";
import type { ComponentProps } from "react";

import { ChartBoundary } from "./chart-boundary";
import { ReportErrorFallback } from "./report-error-fallback";

const chartConfig = {
  revenue: { label: "Revenue", color: "var(--chart-1)" },
} satisfies ChartConfig;

const FOOTNOTE = "Revenue across the selected period";

function RevenueTrendChartContent({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useRevenueSeriesQuery(period);
  const { data: kpis } = usePeriodKpisQuery(period);

  const monthly = isMonthlyBuckets(period);
  const pattern = periodTickPattern(period);
  // Days that haven't happened yet hold nothing — drawn, they read as a crash.
  const points = clipFuturePoints(data ?? [], (p) => p.date).map((point) => {
    const day = parseIsoDate(point.date);
    return { ...point, tick: day ? format(day, pattern) : point.date };
  });

  const trendPct =
    kpis && kpis.prev.revenue
      ? ((kpis.revenue - kpis.prev.revenue) / kpis.prev.revenue) * 100
      : null;

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>{monthly ? "Revenue by month" : "Revenue by day"}</CardTitle>
        <CardDescription>{formatAnalyticsPeriodLabel(period)}</CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[240px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : (
          <ChartContainer config={chartConfig} className="h-[240px] w-full aspect-auto">
            <AreaChart data={points} margin={{ left: 12, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="tick"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={16}
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    formatter={(value) => (
                      <div className="flex w-full items-center justify-between gap-4">
                        <span className="text-muted-foreground">Revenue</span>
                        <span className="font-mono font-medium tabular-nums text-foreground">
                          {formatMoney(Number(value))}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <defs>
                <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="var(--color-revenue)" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <Area
                dataKey="revenue"
                // Not "natural": that spline overshoots below zero between a
                // spike and a $0 day, drawing the line under the baseline.
                type="monotone"
                fill="url(#fillRevenue)"
                fillOpacity={0.4}
                stroke="var(--color-revenue)"
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
      {trendPct !== null && (
        <CardFooter>
          <div className="grid gap-2 text-sm">
            <div className="flex items-center gap-2 font-medium leading-none">
              Trending {trendPct >= 0 ? "up" : "down"} by {Math.abs(trendPct).toFixed(1)}%{" "}
              {periodTrendCaption(period)}
              <IconTrendUp01 className={cn("size-4", trendPct < 0 && "scale-y-[-1]")} />
            </div>
            <div className="leading-none text-muted-foreground">{FOOTNOTE}</div>
          </div>
        </CardFooter>
      )}
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function RevenueTrendChart(props: ComponentProps<typeof RevenueTrendChartContent>) {
  return (
    <ChartBoundary
      name="revenue-trend-chart-render"
      title="Revenue by day"
      chartClassName="h-[240px]"
    >
      <RevenueTrendChartContent {...props} />
    </ChartBoundary>
  );
}
