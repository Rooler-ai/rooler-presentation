"use client";

import { useMemo } from "react";
import { Label, Pie, PieChart } from "recharts";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/components/chart";
import { HoverPrefetchLink } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatAnalyticsPeriodLabel, useLoadsByStatusQuery } from "../hooks/use-analytics";
import { loadsByStatusHref } from "../lib/drill-down";
import type { AnalyticsPeriod, OperationsFigures } from "../model/types";
import type { ComponentProps } from "react";

import { ByCompanyTable, type ByCompanyColumn } from "./by-company-table";
import { ChartBoundary } from "./chart-boundary";
import { ReportErrorFallback } from "./report-error-fallback";

/**
 * Slice colors follow the lifecycle semantics the Top-customers bars set:
 * terminal-good is green, cancelled red, dispatched the brand blue, the rest
 * take the categorical steps; unassigned is the neutral "no status yet".
 */
const STATUS_META = {
  unassigned: { label: "Unassigned", color: "var(--label-tertiary)" },
  assigned: { label: "Assigned", color: "var(--chart-3)" },
  dispatched: { label: "Dispatched", color: "var(--chart-1)" },
  enroute: { label: "Enroute", color: "var(--chart-4)" },
  completed: { label: "Completed", color: "var(--chart-2)" },
  cancelled: { label: "Cancelled", color: "var(--chart-5)" },
} satisfies ChartConfig;

const countOf = (figures: OperationsFigures, ...statuses: string[]): number =>
  figures.statuses
    .filter((cell) => statuses.includes(cell.status))
    .reduce((sum, cell) => sum + cell.count, 0);

/** The funnel per company, folded to fit the narrow card: total / in work / completed. */
const FUNNEL_BY_COMPANY_COLUMNS: ByCompanyColumn<OperationsFigures>[] = [
  { id: "loads", header: "Loads", cell: (f) => f.loads.toLocaleString("en-US") },
  {
    id: "active",
    header: "In work",
    cell: (f) => countOf(f, "assigned", "dispatched", "enroute").toLocaleString("en-US"),
  },
  { id: "completed", header: "Done", cell: (f) => countOf(f, "completed").toLocaleString("en-US") },
];

const chartConfig = {
  count: { label: "Loads" },
  ...STATUS_META,
} satisfies ChartConfig;

function LoadsByStatusChartContent({ period }: { period: AnalyticsPeriod }) {
  const { data: snapshot, isPending, isError, error, refetch } = useLoadsByStatusQuery(period);
  const data = snapshot?.statuses;
  const totalLoads = (data ?? []).reduce((sum, s) => sum + s.count, 0);

  // Zero-count statuses render as invisible zero-degree wedges that still
  // crowd the legend — drop them.
  const slices = useMemo(
    () =>
      (data ?? [])
        .filter((s) => s.count > 0)
        .map((s) => ({ ...s, fill: `var(--color-${s.status})` })),
    [data],
  );

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Loads by status</CardTitle>
        <CardDescription>{formatAnalyticsPeriodLabel(period)}</CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[260px] w-full" />
        ) : isError && snapshot === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : totalLoads === 0 ? (
          <div className="flex h-[260px] items-center justify-center text-sm text-label-secondary">
            No loads this period.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {/* The legend lives OUTSIDE the chart container: inside it a
                second legend row (year shows all six statuses) would steal
                height from the donut and shrink it per granularity. */}
            <ChartContainer config={chartConfig} className="mx-auto aspect-auto h-[220px] w-full">
              <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
                <Pie
                  data={slices}
                  dataKey="count"
                  nameKey="status"
                  innerRadius={60}
                  strokeWidth={5}
                >
                  <Label
                    content={({ viewBox }) => {
                      if (!viewBox || !("cx" in viewBox) || !("cy" in viewBox)) return null;
                      return (
                        <text
                          x={viewBox.cx}
                          y={viewBox.cy}
                          textAnchor="middle"
                          dominantBaseline="middle"
                        >
                          <tspan
                            x={viewBox.cx}
                            y={viewBox.cy}
                            className="fill-foreground text-3xl font-bold"
                          >
                            {totalLoads.toLocaleString()}
                          </tspan>
                          <tspan
                            x={viewBox.cx}
                            y={(viewBox.cy ?? 0) + 24}
                            className="fill-muted-foreground"
                          >
                            Loads
                          </tspan>
                        </text>
                      );
                    }}
                  />
                </Pie>
              </PieChart>
            </ChartContainer>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-label-secondary">
              {slices.map((slice) => {
                const meta = STATUS_META[slice.status as keyof typeof STATUS_META];
                const href = loadsByStatusHref(slice.status);
                const label = (
                  <>
                    <span
                      className="size-2.5 rounded-[2px]"
                      style={{ backgroundColor: meta?.color }}
                    />
                    {meta?.label ?? slice.label}
                  </>
                );
                // The legend doubles as the way into the list: a status
                // opens the loads page on that status.
                return href ? (
                  <HoverPrefetchLink
                    key={slice.status}
                    href={href}
                    className="flex items-center gap-1.5 hover:text-primary hover:underline"
                  >
                    {label}
                  </HoverPrefetchLink>
                ) : (
                  <span key={slice.status} className="flex items-center gap-1.5">
                    {label}
                  </span>
                );
              })}
            </div>
            <ByCompanyTable rows={snapshot?.byCompany} columns={FUNNEL_BY_COMPANY_COLUMNS} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function LoadsByStatusChart(
  props: ComponentProps<typeof LoadsByStatusChartContent>,
) {
  return (
    <ChartBoundary
      name="loads-by-status-chart-render"
      title="Loads by status"
      chartClassName="h-[260px]"
    >
      <LoadsByStatusChartContent {...props} />
    </ChartBoundary>
  );
}
