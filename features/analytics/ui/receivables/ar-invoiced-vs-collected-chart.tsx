"use client";

import { format } from "date-fns";
import { Bar, CartesianGrid, ComposedChart, Line, XAxis } from "recharts";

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
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatMoney, parseIsoDate } from "@/shared/lib/format";
import { formatAnalyticsPeriodLabel } from "../../hooks/use-analytics";
import { useArInvoicedVsCollectedQuery } from "../../hooks/use-receivables-ar";
import type { AnalyticsPeriod } from "../../model/types";
import { clipFuturePoints, periodTickPattern } from "../chart-format";
import type { ComponentProps } from "react";

import { ChartBoundary } from "../chart-boundary";
import { ReportErrorFallback } from "../report-error-fallback";

const chartConfig = {
  invoiced: { label: "Invoiced", color: "var(--chart-1)" },
  collected: { label: "Collected", color: "var(--chart-2)" },
} satisfies ChartConfig;

/**
 * Billed vs banked on one axis: bars are the dollars invoiced out, the line
 * is what actually landed — the gap between them is the collections lag.
 */
function ArInvoicedVsCollectedChartContent({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useArInvoicedVsCollectedQuery(period);

  const pattern = periodTickPattern(period);
  const points = clipFuturePoints(data?.points ?? [], (p) => p.date).map((point) => {
    const day = parseIsoDate(point.date);
    return { ...point, tick: day ? format(day, pattern) : point.date };
  });

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Invoiced vs collected</CardTitle>
        <CardDescription className="text-label-tertiary">
          Billed against banked, {formatAnalyticsPeriodLabel(period)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[240px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !data?.hasData ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-label-tertiary">
            No invoices or collections in this period
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[240px] w-full aspect-auto">
            <ComposedChart data={points} margin={{ left: 12, right: 12 }}>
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
                    formatter={(value, name) => (
                      <div className="flex w-full items-center justify-between gap-4">
                        <span className="text-muted-foreground">
                          {chartConfig[name as keyof typeof chartConfig]?.label ?? name}
                        </span>
                        <span className="font-mono font-medium tabular-nums text-foreground">
                          {formatMoney(Number(value))}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <Bar
                dataKey="invoiced"
                fill="var(--color-invoiced)"
                fillOpacity={0.75}
                radius={[4, 4, 0, 0]}
              />
              <Line
                dataKey="collected"
                type="monotone"
                stroke="var(--color-collected)"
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
export default function ArInvoicedVsCollectedChart(
  props: ComponentProps<typeof ArInvoicedVsCollectedChartContent>,
) {
  return (
    <ChartBoundary
      name="ar-invoiced-vs-collected-chart-render"
      title="Invoiced vs collected"
      chartClassName="h-[240px]"
    >
      <ArInvoicedVsCollectedChartContent {...props} />
    </ChartBoundary>
  );
}
