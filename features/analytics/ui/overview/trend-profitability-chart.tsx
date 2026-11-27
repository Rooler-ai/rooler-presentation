"use client";

import { useMemo } from "react";
import { Bar, CartesianGrid, Cell, ComposedChart, Line, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardFooter, CardHeader } from "@/shared/ui/components/card";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatMoney, formatMoneyCompact } from "@/shared/lib/format";
import type { ProfitabilityTrendPoint } from "../../api/overview-trends";
import { useProfitabilityTrendQuery } from "../../hooks/use-overview-trends";
import type { AnalyticsPeriod } from "../../model/types";
import { TooltipRow } from "../chart-format";
import {
  ChartHeaderLegend,
  effectiveRangeLabel,
  PeriodFlagNotes,
  periodRangeLabel,
  splitByCompleteness,
} from "./trend-period-format";
import type { ComponentProps } from "react";

import { ChartBoundary } from "../chart-boundary";
import { ReportErrorFallback } from "../report-error-fallback";

const chartConfig = {
  gross: { label: "Revenue", color: "var(--chart-1)" },
  totalExpenses: { label: "Expenses", color: "var(--primary-disabled)" },
  marginPct: { label: "Margin %", color: "var(--chart-2)" },
} satisfies ChartConfig;

const LEGEND = [
  { label: "Revenue", color: "var(--chart-1)" },
  { label: "Expenses", color: "var(--primary-disabled)" },
  { label: "Margin %", color: "var(--chart-2)", line: true },
];

/** null = not measured → "—", per BAC-331. */
const pctOrDash = (value: number | null): string => (value === null ? "—" : `${value.toFixed(1)}%`);
const moneyOrDash = (value: number | null): string => (value === null ? "—" : formatMoney(value));

/** "Sep 28 – Oct 4", "Nov 2 – 8 · open" — the bucket's days, not its ISO week number. */
const periodTick = (point: ProfitabilityTrendPoint): string =>
  point.isComplete ? periodRangeLabel(point) : `${periodRangeLabel(point)} · open`;

type ChartPoint = ProfitabilityTrendPoint & {
  tick: string;
  marginSolid: number | null;
  marginDashed: number | null;
};

function ProfitabilityTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: ChartPoint }[];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="grid min-w-[13rem] gap-1.5 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <span className="font-medium text-foreground">{periodRangeLabel(point)}</span>
      <TooltipRow label="Revenue" value={formatMoney(point.gross)} />
      <TooltipRow label="Expenses" value={formatMoney(point.totalExpenses)} />
      <TooltipRow label="Profit" value={formatMoney(point.profit)} />
      <TooltipRow label="Margin" value={pctOrDash(point.marginPct)} />
      <div className="my-0.5 h-px bg-border/50" />
      <TooltipRow label="RPM" value={moneyOrDash(point.rpm)} />
      <TooltipRow label="CPM" value={moneyOrDash(point.cpm)} />
      <TooltipRow label="MPG" value={point.avgMpg === null ? "—" : point.avgMpg.toFixed(1)} />
      <PeriodFlagNotes point={point} />
    </div>
  );
}

/**
 * Revenue vs expenses bars per pay period, margin % as a green line on its
 * own (hidden) axis. The still-running period keeps muted bars, a dashed
 * line tail and an "· open" tick, and stays out of the footer aggregates.
 */
function TrendProfitabilityChartContent({ period }: { period: AnalyticsPeriod }) {
  const { data: series, isPending, isError, error, refetch } = useProfitabilityTrendQuery(period);

  const points = useMemo((): ChartPoint[] => {
    const raw = series?.points ?? [];
    const margin = splitByCompleteness(raw, (p) => p.marginPct);
    return raw.map((point, index) => ({
      ...point,
      tick: periodTick(point),
      marginSolid: margin.solid[index] ?? null,
      marginDashed: margin.dashed[index] ?? null,
    }));
  }, [series]);

  // Footer aggregates self-computed here EXCLUDE incomplete periods (BAC-331 §2).
  const closed = points.filter((p) => p.isComplete && p.marginPct !== null);
  const avgMargin =
    closed.length > 0
      ? closed.reduce((sum, p) => sum + (p.marginPct ?? 0), 0) / closed.length
      : null;
  const best = closed.reduce<ChartPoint | null>(
    (acc, p) => (acc === null || (p.marginPct ?? 0) > (acc.marginPct ?? 0) ? p : acc),
    null,
  );
  const worst = closed.reduce<ChartPoint | null>(
    (acc, p) => (acc === null || (p.marginPct ?? 0) < (acc.marginPct ?? 0) ? p : acc),
    null,
  );

  const subtitle = effectiveRangeLabel(series);
  // Buckets the backend filled with zeros are no activity, not a flat chart.
  const hasActivity = points.some((p) => p.gross !== 0 || p.totalExpenses !== 0);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-[15px] font-semibold text-label">Profitability by pay period</h3>
          <p className="text-xs text-label-tertiary">
            {subtitle ? `${subtitle} · pickup basis` : "Per settlement period · pickup basis"}
          </p>
        </div>
        <ChartHeaderLegend items={LEGEND} />
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[240px] w-full" />
        ) : isError && series === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : !hasActivity ? (
          <div className="flex h-[240px] items-center justify-center text-sm text-label-secondary">
            No profitability data for this period.
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[240px] w-full aspect-auto">
            <ComposedChart data={points} margin={{ left: 12, right: 12 }}>
              {/* recharts 3: the grid follows axis id 0 unless told otherwise, and this
                  chart's axes are named — without the id it draws only its frame. */}
              <CartesianGrid vertical={false} yAxisId="money" />
              <XAxis
                dataKey="tick"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={16}
              />
              <YAxis
                yAxisId="money"
                tickLine={false}
                axisLine={false}
                width={44}
                tickFormatter={(value: number) => formatMoneyCompact(value)}
              />
              {/* Pinned to 0 with headroom: recharts' auto-domain stretches
                  min→max to full card height, turning a 12.1→12.6% drift into
                  a corner-to-corner diagonal. */}
              <YAxis
                yAxisId="pct"
                orientation="right"
                tickLine={false}
                axisLine={false}
                width={36}
                domain={[
                  (dataMin: number) => Math.min(0, Math.floor(dataMin)),
                  (dataMax: number) => Math.max(Math.ceil(dataMax * 1.4), 10),
                ]}
                tickFormatter={(value: number) => `${value}%`}
              />
              <ChartTooltip cursor={false} content={<ProfitabilityTooltip />} />
              <Bar
                yAxisId="money"
                dataKey="gross"
                fill="var(--color-gross)"
                radius={4}
                maxBarSize={28}
              >
                {points.map((point) => (
                  <Cell key={point.periodLabel} fillOpacity={point.isComplete ? 1 : 0.45} />
                ))}
              </Bar>
              <Bar
                yAxisId="money"
                dataKey="totalExpenses"
                fill="var(--color-totalExpenses)"
                radius={4}
                maxBarSize={28}
              >
                {points.map((point) => (
                  <Cell key={point.periodLabel} fillOpacity={point.isComplete ? 1 : 0.45} />
                ))}
              </Bar>
              <Line
                yAxisId="pct"
                dataKey="marginSolid"
                type="monotone"
                stroke="var(--color-marginPct)"
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls={false}
              />
              <Line
                yAxisId="pct"
                dataKey="marginDashed"
                type="monotone"
                stroke="var(--color-marginPct)"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 3 }}
                connectNulls={false}
              />
            </ComposedChart>
          </ChartContainer>
        )}
      </CardContent>
      {avgMargin !== null && (
        <CardFooter className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line !pt-3 text-xs text-label-secondary">
          <span>
            Avg margin <b className="font-semibold text-label">{avgMargin.toFixed(1)}%</b>{" "}
            <span className="text-label-tertiary">(closed periods only)</span>
          </span>
          {best && (
            <span>
              Best{" "}
              <b className="font-semibold text-accent-green">
                {periodRangeLabel(best)} · {pctOrDash(best.marginPct)}
              </b>
            </span>
          )}
          {worst && worst !== best && (
            <span>
              Worst{" "}
              <b className="font-semibold text-status-red">
                {periodRangeLabel(worst)} · {pctOrDash(worst.marginPct)}
              </b>
            </span>
          )}
        </CardFooter>
      )}
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function TrendProfitabilityChart(
  props: ComponentProps<typeof TrendProfitabilityChartContent>,
) {
  return (
    <ChartBoundary
      name="trend-profitability-chart-render"
      title="Profitability by pay period"
      chartClassName="h-[240px]"
    >
      <TrendProfitabilityChartContent {...props} />
    </ChartBoundary>
  );
}
