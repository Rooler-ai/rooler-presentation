"use client";

import { useId } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartTooltip, type ChartConfig } from "@/shared/ui/components/chart";

import { ChartLegendPills } from "./chart-legend-pills";

/** One plotted band: the key its value sits under in every `FuelTrendPoint`. */
export type FuelTrendSeries = {
  key: string;
  label: string;
  /** A `--chart-*` token, never a literal colour. */
  color: string;
};

/**
 * `x` is the axis label; every series key carries that period's value.
 * `null` = no measurement (e.g. no telematics) — the band breaks there and the
 * tooltip shows "—"; it must never be collapsed to 0.
 */
export type FuelTrendPoint = { x: string } & Record<string, string | number | null>;

export type FuelTrendChartProps = {
  /** Front-to-back: the first series is drawn last, so it reads on top. */
  series: FuelTrendSeries[];
  data: FuelTrendPoint[];
  /** Formats the tooltip figures; the raw number by default. */
  formatValue?: (value: number, series: FuelTrendSeries) => string;
};

/**
 * Hover card (Figma 1535:111017 / 1988:160715): one "label over semibold value"
 * block per series, split by rules — no day header, no colour dots.
 */
function FuelTrendTooltip({
  active,
  payload,
  series,
  formatValue,
}: {
  active?: boolean;
  payload?: { dataKey?: string | number; value?: number }[];
  series: FuelTrendSeries[];
  formatValue: (value: number, series: FuelTrendSeries) => string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="flex flex-col gap-1 rounded-lg border border-primary bg-surface-secondary px-2 py-1 shadow-[0_2px_12px_0_rgba(0,0,0,0.15)]">
      {series.map((entry, index) => {
        const raw = payload.find((point) => point.dataKey === entry.key)?.value;
        return (
          <div key={entry.key} className="flex flex-col">
            {index > 0 ? <div className="mb-1 h-px w-full bg-line" /> : null}
            <span className="text-xs/4 font-medium text-label-secondary">{entry.label}</span>
            <span className="text-sm/[18px] font-semibold tabular-nums text-label">
              {raw == null ? "—" : formatValue(raw, entry)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Stacked-looking area trend behind a Fuel tab's cost charts — two bands for a
 * driver (Cost, Efficiency), three for a truck (Toll, Cost, Efficiency). Purely
 * presentational so both hosts feed it their own series.
 *
 * Default export so a `.lazy` wrapper can `dynamic()` it.
 */
export default function FuelTrendChart({ series, data, formatValue }: FuelTrendChartProps) {
  // Gradient ids are document-global; scope them so two charts on one page
  // can plot the same series key without stealing each other's fill.
  const gradientPrefix = useId().replace(/:/g, "");
  const format = formatValue ?? ((value: number) => String(value));

  const chartConfig = Object.fromEntries(
    series.map((entry) => [entry.key, { label: entry.label, color: entry.color }]),
  ) satisfies ChartConfig;

  // Legend order reads front-to-back, so the last series is painted first and
  // the leading one ends up on top of the shorter bands beneath it.
  const paintOrder = [...series].reverse();

  return (
    <div className="flex h-full min-h-[240px] w-full flex-col gap-2">
      <ChartLegendPills items={series.map(({ label, color }) => ({ label, color }))} />

      <ChartContainer config={chartConfig} className="aspect-auto h-full min-h-0 w-full flex-1">
        <AreaChart data={data} margin={{ left: 4, right: 12, top: 8 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="x"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={8}
            interval={0}
          />
          {/* Costs and efficiency are never negative — pin the floor so the
              axis can't grow a below-zero band. */}
          <YAxis tickLine={false} axisLine={false} tickMargin={8} width={40} domain={[0, "auto"]} />
          <ChartTooltip
            // The design's hover state is a dashed rule down to the points.
            cursor={{ stroke: `var(--color-${series[0]?.key ?? ""})`, strokeDasharray: "4 4" }}
            content={<FuelTrendTooltip series={series} formatValue={format} />}
          />
          <defs>
            {series.map((entry) => (
              <linearGradient
                key={entry.key}
                id={`${gradientPrefix}-${entry.key}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={`var(--color-${entry.key})`} stopOpacity={0.3} />
                <stop offset="100%" stopColor={`var(--color-${entry.key})`} stopOpacity={0.05} />
              </linearGradient>
            ))}
          </defs>
          {paintOrder.map((entry) => (
            <Area
              key={entry.key}
              dataKey={entry.key}
              // Monotone, not natural: a natural spline undershoots on spiky
              // series (zero-spend days beside a big purchase) and paints the
              // band below zero.
              type="monotone"
              fill={`url(#${gradientPrefix}-${entry.key})`}
              stroke={`var(--color-${entry.key})`}
              strokeWidth={2}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--color-surface)" }}
            />
          ))}
        </AreaChart>
      </ChartContainer>
    </div>
  );
}
