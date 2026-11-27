"use client";

import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardHeader } from "@/shared/ui/components/card";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatMiles } from "@/shared/lib/format";
import type { MilesTrendPoint } from "../../api/overview-trends";
import { useEmptyLoadedTrendQuery } from "../../hooks/use-overview-trends";
import type { AnalyticsPeriod } from "../../model/types";
import { TooltipRow } from "../chart-format";
import {
  ChartHeaderLegend,
  effectiveRangeLabel,
  PeriodFlagNotes,
  periodRangeLabel,
} from "./trend-period-format";
import type { ComponentProps } from "react";

import { ChartBoundary } from "../chart-boundary";
import { ReportErrorFallback } from "../report-error-fallback";

const chartConfig = {
  loadedMiles: { label: "Loaded", color: "var(--chart-1)" },
  emptyMiles: { label: "Empty", color: "var(--accent-orange)" },
} satisfies ChartConfig;

const LEGEND = [
  { label: "Loaded", color: "var(--chart-1)" },
  { label: "Empty", color: "var(--accent-orange)" },
];

const compactMiles = (value: number) =>
  new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);

type ChartPoint = MilesTrendPoint & { tick: string };

/** "Sep 28 – Oct 4 · 20.6%" — the bucket's days carry its deadhead share; open buckets say so. */
const deadheadTick = (point: MilesTrendPoint): string => {
  const days = periodRangeLabel(point);
  if (!point.isComplete) return `${days} · open`;
  return point.deadheadPct === null ? days : `${days} · ${point.deadheadPct.toFixed(1)}%`;
};

function MilesTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: ChartPoint }[];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="grid min-w-[12rem] gap-1.5 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <span className="font-medium text-foreground">{periodRangeLabel(point)}</span>
      <TooltipRow label="Loaded" value={formatMiles(point.loadedMiles)} />
      <TooltipRow label="Empty" value={formatMiles(point.emptyMiles)} />
      <TooltipRow
        label="Deadhead"
        value={point.deadheadPct === null ? "—" : `${point.deadheadPct.toFixed(1)}%`}
      />
      <TooltipRow label="Trips" value={String(point.trips)} />
      <PeriodFlagNotes point={point} />
    </div>
  );
}

/**
 * Loaded + empty miles stacked per pay period; each period's deadhead share
 * rides on its axis label. The headline average counts COMPLETE periods only
 * (BAC-331 §2); the running period draws muted with an "· open" tick.
 */
function TrendEmptyLoadedChartContent({ period }: { period: AnalyticsPeriod }) {
  const { data: series, isPending, isError, error, refetch } = useEmptyLoadedTrendQuery(period);

  const points = useMemo(
    (): ChartPoint[] =>
      (series?.points ?? []).map((point) => ({ ...point, tick: deadheadTick(point) })),
    [series],
  );

  // Buckets the backend filled with zeros are no activity, not a flat chart.
  const hasActivity = points.some((p) => p.loadedMiles !== 0 || p.emptyMiles !== 0);
  const completeDeadheads = points.filter((p) => p.isComplete && p.deadheadPct !== null);
  const avgDeadhead =
    completeDeadheads.length > 0
      ? completeDeadheads.reduce((sum, p) => sum + (p.deadheadPct ?? 0), 0) /
        completeDeadheads.length
      : null;

  const range = effectiveRangeLabel(series);
  const subtitle = [
    range,
    avgDeadhead === null ? null : `avg deadhead ${avgDeadhead.toFixed(1)}% (closed periods)`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card className="h-full rounded-xl">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[15px] font-semibold text-label">Empty vs loaded miles</h3>
          <p className="text-xs text-label-tertiary">{subtitle || "Miles split per pay period"}</p>
        </div>
        <ChartHeaderLegend items={LEGEND} />
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[220px] w-full" />
        ) : isError && series === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !hasActivity ? (
          <div className="flex h-[220px] items-center justify-center text-sm text-label-secondary">
            No mileage data for this period.
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[220px] w-full aspect-auto">
            <BarChart data={points} margin={{ left: 12, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="tick"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={12}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={40}
                tickFormatter={(value: number) => compactMiles(value)}
              />
              <ChartTooltip cursor={false} content={<MilesTooltip />} />
              <Bar
                dataKey="loadedMiles"
                stackId="miles"
                fill="var(--color-loadedMiles)"
                radius={[0, 0, 4, 4]}
                maxBarSize={48}
              >
                {points.map((point) => (
                  <Cell key={point.periodLabel} fillOpacity={point.isComplete ? 1 : 0.45} />
                ))}
              </Bar>
              <Bar
                dataKey="emptyMiles"
                stackId="miles"
                fill="var(--color-emptyMiles)"
                radius={[4, 4, 0, 0]}
                maxBarSize={48}
              >
                {points.map((point) => (
                  <Cell key={point.periodLabel} fillOpacity={point.isComplete ? 1 : 0.45} />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function TrendEmptyLoadedChart(
  props: ComponentProps<typeof TrendEmptyLoadedChartContent>,
) {
  return (
    <ChartBoundary
      name="trend-empty-loaded-chart-render"
      title="Empty vs loaded miles"
      chartClassName="h-[220px]"
    >
      <TrendEmptyLoadedChartContent {...props} />
    </ChartBoundary>
  );
}
