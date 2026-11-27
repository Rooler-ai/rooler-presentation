"use client";

import { Cell, Pie, PieChart } from "recharts";

import { ChartContainer, type ChartConfig } from "@/shared/ui/components/chart";

/** Green for the fuel that moved a load, red for the fuel that didn't. */
const chartConfig = {
  used: { label: "Used", color: "var(--chart-1)" },
  wasted: { label: "Wasted", color: "var(--chart-5)" },
} satisfies ChartConfig;

export type FuelUsageDonutProps = {
  /** Share of fuel that moved a load, 0–100. */
  usedPct: number;
  /** Share burnt idling or deadheading, 0–100. */
  wastedPct: number;
  /** Distinguishes "still fetching" from "the split is genuinely empty". */
  isLoading?: boolean;
};

/**
 * Used/wasted split as a two-layer ring (Figma 1535:110772). Presentational —
 * the caller owns where the percentages come from, so the driver tab can feed
 * it the analytics endpoint and the truck tab its pending stand-in.
 *
 * Default export so a `.lazy` wrapper can `dynamic()` it.
 */
export default function FuelUsageDonut({ usedPct, wastedPct, isLoading }: FuelUsageDonutProps) {
  const used = usedPct || 0;
  const wasted = wastedPct || 0;
  const hasData = used + wasted > 0;

  const slices = [
    { key: "wasted", value: wasted },
    { key: "used", value: hasData ? used : 100 },
  ];

  // Centre the small wasted arc on 3 o'clock: start half its sweep above East
  // and run clockwise, so red sits on the right and green wraps the rest.
  const wastedHalfAngle = ((wasted / 100) * 360) / 2;

  // Shared angle geometry for every ring layer, so segments and gaps align.
  const ring = {
    data: slices,
    dataKey: "value",
    nameKey: "key",
    startAngle: wastedHalfAngle,
    endAngle: wastedHalfAngle - 360,
    paddingAngle: hasData ? 2 : 0,
    cornerRadius: 5,
    strokeWidth: 0,
    isAnimationActive: false,
  };

  return (
    <div className="relative flex size-full items-center justify-center">
      <ChartContainer config={chartConfig} className="aspect-square h-[220px] max-h-full">
        <PieChart>
          {/* The pale track — a tinted band filling inward from the stroke. */}
          <Pie {...ring} innerRadius="76%" outerRadius="100%" fillOpacity={0.15}>
            {slices.map((slice) => (
              <Cell key={slice.key} fill={`var(--color-${slice.key})`} />
            ))}
          </Pie>
          {/* The solid stroke on the outer edge — used and wasted the same width. */}
          <Pie {...ring} innerRadius="93%" outerRadius="100%">
            {slices.map((slice) => (
              <Cell key={slice.key} fill={`var(--color-${slice.key})`} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>

      {/* Centre labels sit inside the ring — used on the left, wasted on the
          right, each in its arc's colour, as the design draws them. */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        {hasData ? (
          <div className="flex w-[134px] items-center justify-between">
            <span className="text-base font-bold tabular-nums text-primary">
              {Math.round(used)}%
            </span>
            <span className="text-base font-bold tabular-nums text-accent-red">
              {Math.round(wasted)}%
            </span>
          </div>
        ) : (
          <span className="text-sm/5 font-medium text-label-tertiary">
            {isLoading ? "Loading…" : "No fuel data"}
          </span>
        )}
      </div>
    </div>
  );
}
