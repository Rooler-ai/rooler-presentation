"use client";

import { useState } from "react";
import { parseISO } from "date-fns";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useDriverWeeklyEarningsQuery } from "../../../hooks/use-driver-analytics";

/** One chart column: a week's company/driver earnings split. */
interface EarningsPoint {
  /** X-axis label ("Jul 7") — unique per column. */
  label: string;
  companyProfit: number;
  driverProfit: number;
}

const weekLabel = (week: string): string =>
  parseISO(week).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Height of an x-axis label row + its gap inside a column. */
const X_LABEL_SPACE = "24px";

/** Tooltip zone above the top tick (Figma: 100k sits ~40px below the plot top). */
const AXIS_HEADROOM = "40px";

const TICK_STEPS = [5_000, 10_000, 20_000, 25_000, 50_000];

/** Descending 5k-multiple axis values, at most 10; the top one caps the scale. */
const buildTicks = (maxTotal: number): number[] => {
  const step = TICK_STEPS.find((candidate) => Math.ceil(maxTotal / candidate) <= 10) ?? 50_000;
  const count = Math.max(Math.ceil(maxTotal / step), 2);
  return Array.from({ length: count }, (_, index) => (count - index) * step);
};

const formatTick = (value: number) => `${value / 1_000}K`;

/** "48 000$" — whole dollars, space-grouped thousands, as in the Figma tooltip. */
const formatAmount = (value: number) =>
  `${value.toLocaleString("en-US", { maximumFractionDigits: 0 }).replaceAll(",", " ")}$`;

function LegendChip({ swatchClassName, label }: { swatchClassName: string; label: string }) {
  return (
    <span className="flex h-6 items-stretch overflow-hidden rounded-lg">
      <span className={cn("w-[25px] shrink-0", swatchClassName)} />
      <span className="flex items-center rounded-r-lg border-y border-r border-line pl-1.5 pr-3 text-xs/4 font-medium text-label">
        {label}
      </span>
    </span>
  );
}

function LoadProfitBar({
  point,
  plotMax,
  flipTooltip,
  active,
  onHover,
}: {
  point: EarningsPoint;
  plotMax: number;
  /** Last column: the tooltip flips left of the drop line to stay in the panel. */
  flipTooltip?: boolean;
  active: boolean;
  onHover: (hovering: boolean) => void;
}) {
  const total = point.companyProfit + point.driverProfit;
  const companyShare = total > 0 ? (point.companyProfit / total) * 100 : 0;

  const barHeight = `calc((100% - ${X_LABEL_SPACE} - ${AXIS_HEADROOM}) * ${total / plotMax})`;

  return (
    <div className="relative flex h-full min-w-0 max-w-[82px] flex-1 basis-0 flex-col justify-end gap-1">
      {/* The bar is the hover target; the overlay is positioned against the column. */}
      <div
        style={{ height: barHeight }}
        onMouseEnter={() => onHover(true)}
        onMouseLeave={() => onHover(false)}
      >
        {/* Figma 1425:105780: the dashed drop line sits on the column axis and
            runs from the tooltip's vertical middle down to the bar top; the
            tooltip hangs just right of the axis at the plot top. */}
        <div
          className={cn("pointer-events-none absolute inset-x-0 top-0 z-10", !active && "hidden")}
          style={{ bottom: `calc(${barHeight} + ${X_LABEL_SPACE})` }}
        >
          <span className="absolute top-[23px] left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-primary-disabled" />
          <span className="absolute inset-y-0 left-1/2 mt-[29px] w-px border-l border-dashed border-primary-disabled" />
          {/* Figma's 65px is the floor, not the width: a six-figure week would
              be clipped by it. Both bands stretch to the wider amount. */}
          <div
            className={cn(
              "absolute top-1 flex w-max min-w-[65px] flex-col overflow-hidden rounded-lg text-xs/[18px] font-semibold whitespace-nowrap text-white shadow-[0px_2px_12px_0px_rgba(0,0,0,0.15)]",
              flipTooltip ? "right-1/2 mr-1" : "left-1/2 ml-1",
            )}
          >
            <span className="bg-primary-disabled px-2 py-0.5">
              {formatAmount(point.companyProfit)}
            </span>
            <span className="bg-primary px-2 py-0.5">{formatAmount(point.driverProfit)}</span>
          </div>
        </div>

        {/* Grey company/driver split at rest; the greens only on the active column. */}
        <div
          className={cn(
            "flex h-full w-full flex-col overflow-hidden rounded-xl transition-colors",
            active ? "bg-primary shadow-[0px_2px_12px_0px_rgba(0,0,0,0.15)]" : "bg-surface-card",
          )}
        >
          <div
            className={cn(
              "w-full transition-colors",
              active ? "bg-primary-disabled" : "bg-surface-tertiary",
            )}
            style={{ height: `${companyShare}%` }}
          />
        </div>
      </div>
      <span className="h-5 w-full truncate text-center text-sm/5 font-medium text-label">
        {point.label}
      </span>
    </div>
  );
}

/** The loading columns' heights (% of the plot) — uneven, like a real quarter. */
const LOADING_BAR_HEIGHTS = [46, 62, 38, 70, 54, 80, 44, 66, 58, 72, 50, 64];

/**
 * Weekly company/driver earnings split (Figma 1425:105698 visuals, data from
 * `GET /analytics/driver-weekly-earnings`, BAC-305). Bars are hand-rolled:
 * the design's two-tone grey resting state, hover-only greens, capped column
 * width and the stacked green tooltip don't map onto Recharts without
 * fighting it.
 */
export function DriverEarningsChart({ driverUuid }: { driverUuid: string }) {
  const { data, isLoading } = useDriverWeeklyEarningsQuery(driverUuid);
  const points: EarningsPoint[] = (data ?? [])
    .filter((row) => row.week)
    .map((row) => ({
      label: weekLabel(row.week),
      // The row serializes both earnings figures as decimal strings.
      companyProfit: Number(row.company_earnings),
      driverProfit: Number(row.driver_earnings),
    }));
  const maxTotal = Math.max(0, ...points.map((point) => point.companyProfit + point.driverProfit));
  const ticks = buildTicks(maxTotal);
  const plotMax = ticks[0] ?? maxTotal;

  /* The first column arrives highlighted so the panel isn't all grey; the
     first hover hands control over to the pointer for good. */
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [interacted, setInteracted] = useState(false);
  const activeIndex = hoveredIndex ?? (interacted ? null : 0);

  return (
    <section className="flex flex-col gap-2 bg-surface p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg/6 font-semibold text-label">Earnings</h3>
        <div className="flex items-center gap-1.5">
          <LegendChip swatchClassName="bg-primary-disabled" label="Company earnings" />
          <LegendChip swatchClassName="bg-primary" label="Driver earnings" />
        </div>
      </div>

      {/* Taller than the Figma frame's 311px: the extra headroom keeps the
          hover tooltip and its dashed drop line inside the panel. */}
      <div className="relative h-[348px] overflow-hidden rounded-2xl border border-line">
        {isLoading ? (
          // The weekly columns' place, rising from the bars' baseline.
          <div
            aria-hidden
            className="absolute inset-y-3 right-3 left-14 flex items-end gap-2 pt-11 pb-4"
          >
            {LOADING_BAR_HEIGHTS.map((height, index) => (
              <Skeleton
                key={index}
                className="max-w-[82px] flex-1 rounded-lg"
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
        ) : points.length === 0 ? (
          <div className="absolute inset-0 flex items-center justify-center text-sm/5 font-medium text-label-tertiary">
            No earnings recorded yet.
          </div>
        ) : null}
        {/* Axis labels: the top tick sits below the tooltip headroom, the
            bottom one lands on the bars' baseline (Figma 1425:105712). */}
        <div className="absolute top-[44px] bottom-7 left-3 flex w-8 flex-col justify-between">
          {ticks.map((value) => (
            <span key={value} className="text-xs/4 font-medium uppercase text-label-secondary">
              {formatTick(value)}
            </span>
          ))}
        </div>

        {/* Bars share the gridlines' baseline; columns cap at the design's 82px. */}
        <div className="absolute inset-y-3 right-3 left-14 flex items-stretch gap-2">
          {points.map((point, index) => (
            <LoadProfitBar
              key={point.label}
              point={point}
              plotMax={plotMax}
              flipTooltip={index === points.length - 1}
              active={activeIndex === index}
              onHover={(hovering) => {
                if (hovering) {
                  setInteracted(true);
                  setHoveredIndex(index);
                } else {
                  setHoveredIndex((current) => (current === index ? null : current));
                }
              }}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
