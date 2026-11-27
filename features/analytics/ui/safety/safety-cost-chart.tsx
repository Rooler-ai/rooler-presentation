"use client";

import { format, parseISO } from "date-fns";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { formatMoney, formatMoneyCompact } from "@/shared/lib/format";
import { Card, CardContent, CardHeader } from "@/shared/ui/components/card";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import type { SafetyCostMonth } from "../../api/safety-analytics";
import { useSafetyCostByMonthQuery } from "../../hooks/use-safety-analytics";
import type { AnalyticsPeriod } from "../../model/types";
import { TooltipRow } from "../chart-format";
import type { ComponentProps } from "react";

import { ChartBoundary } from "../chart-boundary";
import { ReportErrorFallback } from "../report-error-fallback";

const chartConfig = {
  claimsCost: { label: "Claims", color: "var(--chart-5)" },
  inspectionsCost: { label: "Inspections", color: "var(--chart-3)" },
} satisfies ChartConfig;

const countLabel = (value: number | null): string => (value === null ? "—" : String(value));

function SafetyCostTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: SafetyCostMonth }[];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="grid min-w-[11rem] gap-1.5 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <span className="font-medium text-foreground">
        {format(parseISO(point.month), "MMMM yyyy")}
      </span>
      <TooltipRow
        label={`Claims (${countLabel(point.claimsCount)})`}
        value={formatMoney(point.claimsCost)}
      />
      <TooltipRow
        label={`Inspections (${countLabel(point.inspectionsCount)})`}
        value={formatMoney(point.inspectionsCost)}
      />
      <div className="my-0.5 h-px bg-border/50" />
      <TooltipRow label="Total" value={formatMoney(point.totalCost)} />
    </div>
  );
}

/**
 * Company safety spend per month (`safety-cost-by-month` — the catalog's 53rd
 * endpoint, absent from the BAC-331 tables): claims + inspections stacked.
 * Monthly buckets need a body, so the query widens short windows to ~6 months.
 */
function SafetyCostChartContent({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useSafetyCostByMonthQuery(period);
  const points = data ?? [];
  const total = points.reduce((sum, p) => sum + p.totalCost, 0);

  return (
    <Card className="rounded-xl">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[15px] font-semibold text-label">Safety cost by month</h3>
          <p className="text-xs text-label-tertiary">
            Claims and inspections spend · last {points.length || "6"} months
          </p>
        </div>
        {/* No total over a failed request: "$0" would read as a real figure. */}
        {isError && data === undefined ? null : (
          <span className="text-xs text-label-secondary">
            Total <b className="font-semibold text-label">{formatMoney(total)}</b>
          </span>
        )}
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[220px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : points.length === 0 ? (
          <div className="flex h-[220px] items-center justify-center text-sm text-label-secondary">
            No safety costs recorded for this window.
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[220px] w-full aspect-auto">
            <BarChart data={points} margin={{ left: 12, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tickFormatter={(value: string) => format(parseISO(value), "MMM")}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={44}
                tickFormatter={(value: number) => formatMoneyCompact(value)}
              />
              <ChartTooltip cursor={false} content={<SafetyCostTooltip />} />
              <Bar
                dataKey="claimsCost"
                stackId="cost"
                fill="var(--color-claimsCost)"
                radius={[0, 0, 4, 4]}
                maxBarSize={36}
              />
              <Bar
                dataKey="inspectionsCost"
                stackId="cost"
                fill="var(--color-inspectionsCost)"
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function SafetyCostChart(props: ComponentProps<typeof SafetyCostChartContent>) {
  return (
    <ChartBoundary
      name="safety-cost-chart-render"
      title="Safety cost by month"
      chartClassName="h-[220px]"
      cardClassName="rounded-xl"
    >
      <SafetyCostChartContent {...props} />
    </ChartBoundary>
  );
}
