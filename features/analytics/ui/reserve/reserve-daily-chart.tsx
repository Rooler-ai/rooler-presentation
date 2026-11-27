"use client";

import { format } from "date-fns";
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatMoney, parseIsoDate } from "@/shared/lib/format";
import type { ReservePoint } from "../../api/reserve-analytics";
import { formatAnalyticsPeriodLabel } from "../../hooks/use-analytics";
import { useReserveDailyQuery } from "../../hooks/use-reserve-analytics";
import type { AnalyticsPeriod } from "../../model/types";
import { clipFuturePoints, isMonthlyBuckets, periodTickPattern, TooltipRow } from "../chart-format";
import type { ComponentProps } from "react";

import { ChartBoundary } from "../chart-boundary";
import { ReportErrorFallback } from "../report-error-fallback";

const chartConfig = {
  reserve: { label: "Reserve", color: "var(--chart-1)" },
} satisfies ChartConfig;

/** The margin's both sides in one hover: broker in, driver out, reserve kept. */
function ReserveTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: ReservePoint & { tick: string } }[];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  const day = parseIsoDate(point.date);
  return (
    <div className="grid min-w-[11rem] gap-1.5 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <span className="font-medium text-foreground">
        {day ? format(day, "MMM d, yyyy") : point.date}
      </span>
      <TooltipRow label="Broker pay" value={formatMoney(point.brokerPay)} />
      <TooltipRow label="Driver pay" value={formatMoney(point.driverPay)} />
      <div className="my-0.5 h-px bg-border/50" />
      <TooltipRow label="Reserve" value={formatMoney(point.reserve)} />
    </div>
  );
}

/**
 * Reserve (broker pay − driver pay) across the period — the company-margin
 * trend, NOT the factoring reserve. Daily points; the year view and long
 * custom slices arrive pre-bucketed into months by the mapper.
 */
function ReserveDailyChartContent({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useReserveDailyQuery(period);

  const pattern = periodTickPattern(period);
  const points = clipFuturePoints(data ?? [], (p) => p.date).map((point) => {
    const day = parseIsoDate(point.date);
    return { ...point, tick: day ? format(day, pattern) : point.date };
  });

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>{isMonthlyBuckets(period) ? "Reserve by month" : "Reserve by day"}</CardTitle>
        <CardDescription className="text-label-tertiary">
          Company margin kept per {isMonthlyBuckets(period) ? "month" : "day"} —{" "}
          {formatAnalyticsPeriodLabel(period)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[240px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !points.length ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-label-secondary">
            No reserve activity this period.
          </div>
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
              <ChartTooltip cursor={false} content={<ReserveTooltip />} />
              <defs>
                <linearGradient id="fillReserve" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-reserve)" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="var(--color-reserve)" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <Area
                dataKey="reserve"
                // Not "natural": that spline overshoots below zero between a
                // spike and a $0 day, drawing the line under the baseline.
                type="monotone"
                fill="url(#fillReserve)"
                fillOpacity={0.4}
                stroke="var(--color-reserve)"
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function ReserveDailyChart(props: ComponentProps<typeof ReserveDailyChartContent>) {
  return (
    <ChartBoundary
      name="reserve-daily-chart-render"
      title="Reserve by day"
      chartClassName="h-[240px]"
    >
      <ReserveDailyChartContent {...props} />
    </ChartBoundary>
  );
}
