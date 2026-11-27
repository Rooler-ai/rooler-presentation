"use client";

import { useLayoutEffect, useRef } from "react";

import { SAFETY_BASIC_META } from "@/entities/safety";
import type { ViolationSummary } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import {
  CHART_STACK_ORDER,
  chartAriaLabel,
  chartMax,
  chartMonthTitle,
  chartTick,
  yearMonths,
  type ChartMonth,
  type ScoredBasic,
} from "../lib/violation-board";

/**
 * The tallest bar: the 306px plot less its 16px padding, the total over the
 * bar and the month under it (Figma 6046:88055).
 */
const BAR_AREA_PX = 230;

/** The legend when nothing has points yet. */
const DEFAULT_LEGEND: readonly ScoredBasic[] = ["VM", "UD", "HOS", "DF"];

/** The rounding of a tall bar; a short one rounds less, so it never reads as a pill. */
const BAR_RADIUS_PX = 8;

/** A bar's height for its total, and a corner of at most a quarter of it. */
const barStyle = (total: number, max: number) => {
  const height = Math.max(4, (total / max) * BAR_AREA_PX);
  return { height, borderRadius: Math.min(BAR_RADIUS_PX, height / 4) };
};

/**
 * A resting bar's greys, darkest at the bottom (Figma 6016:86204), by the
 * BASIC's place in the stack. Shades of one token, so dark mode follows.
 */
const REST_SHADES = [
  "bg-label-secondary/40",
  "bg-label-secondary/30",
  "bg-label-secondary/20",
  "bg-label-secondary/12",
  "bg-label-secondary/6",
  "bg-label-secondary/3",
] as const;

/**
 * "Points today, by month of the inspection" (Figma 6046:88039): the title
 * with the BASIC legend on its row, then the calendar's year, January to
 * December, in a bordered card — the total over a rounded bar stacked by
 * BASIC (VM at the bottom, then UD, HOS, DF, CS, HM), the month under it. A
 * bar rests in greys and takes the BASIC colours under the pointer, its parts
 * a pixel apart (6016:86205); a chosen month stays in colour. Columns are at
 * least 54px, so a narrow card scrolls sideways, opened on the chosen month or
 * the latest. Plain markup rather than Recharts: the BASIC colours are the
 * Safety boards' fixed `SAFETY_BASIC_META` fills (the shared chart only takes
 * `--chart-*` colours).
 */
export function PointsByMonthChart({
  summary,
  focus,
}: {
  summary: ViolationSummary;
  /** The header calendar's year, and its month (0–11) when one is chosen. */
  focus: { year: number; month: number | null };
}) {
  const months = yearMonths(summary, focus.year);
  const activeIndex = focus.month;
  const max = chartMax(months);
  const drawn = CHART_STACK_ORDER.filter((basic) => months.some((m) => m.byBasic[basic] > 0));
  const legend = drawn.length > 0 ? drawn : DEFAULT_LEGEND;

  // A period wider than the card opens on its latest months, or on the chosen one.
  const plotRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const plot = plotRef.current;
    if (!plot) return;
    const active = plot.querySelector<HTMLElement>("[data-active=true]");
    plot.scrollLeft = active
      ? active.offsetLeft - (plot.clientWidth - active.clientWidth) / 2
      : plot.scrollWidth;
  }, [months.length, activeIndex]);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 className="text-lg/6 font-semibold text-label">
          Points today, by month of the inspection
        </h2>
        <ul className="flex flex-wrap gap-x-3 gap-y-1">
          {legend.map((basic) => (
            <li
              key={basic}
              className="flex items-center gap-1.5 text-sm/5 font-medium text-label-secondary"
            >
              <span
                aria-hidden
                className={cn("size-3 rounded-full", SAFETY_BASIC_META[basic].dotClass)}
              />
              {SAFETY_BASIC_META[basic].shortName}
            </li>
          ))}
        </ul>
      </div>

      <div
        ref={plotRef}
        role="img"
        aria-label={chartAriaLabel(months)}
        className="flex h-[306px] items-end gap-2 overflow-x-auto rounded-2xl border border-line p-4"
      >
        {months.map((month, index) => (
          <div
            key={month.month}
            // The calendar's month: the pointer's look, kept (see the group-data classes).
            data-active={index === activeIndex}
            className="group flex h-full min-w-[54px] flex-1 flex-col items-center justify-end gap-1"
          >
            <span className="h-4 text-xs/4 font-medium text-label-secondary tabular-nums group-hover:text-label group-data-[active=true]:text-label">
              {month.total > 0 ? month.total : null}
            </span>
            {month.total > 0 ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div
                    aria-label={chartMonthTitle(month)}
                    className="flex w-full flex-col-reverse overflow-hidden bg-surface-card group-hover:gap-px group-hover:shadow-chart-bar group-data-[active=true]:gap-px"
                    style={barStyle(month.total, max)}
                  >
                    {drawn.map((basic, place) => {
                      const value = month.byBasic[basic];
                      if (value <= 0) return null;
                      return (
                        <span
                          key={basic}
                          className={cn(
                            "relative block w-full group-hover:rounded-[2px] group-data-[active=true]:rounded-[2px]",
                            SAFETY_BASIC_META[basic].dotClass,
                          )}
                          // Shares of the bar, so the stack always fills it exactly.
                          style={{ flex: `${value} 1 0` }}
                        >
                          {/* The resting grey over the colour, opaque (the surface under
                          the shade), lifted under the pointer. */}
                          <span
                            aria-hidden
                            className="absolute inset-0 bg-surface group-hover:opacity-0 group-data-[active=true]:opacity-0"
                          >
                            <span className={cn("block size-full", REST_SHADES[place])} />
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </TooltipTrigger>
                <MonthBreakdown month={month} drawn={drawn} />
              </Tooltip>
            ) : null}
            <span aria-hidden className="h-5 text-sm/5 font-medium whitespace-nowrap text-label">
              {chartTick(months, index)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * A bar's breakdown beside it on hover (Figma 6131:96148): one row per BASIC
 * with points that month, top of the stack first — its dot, name and points.
 * A portal popover, so a column at the plot's edge never cuts it off.
 */
function MonthBreakdown({ month, drawn }: { month: ChartMonth; drawn: readonly ScoredBasic[] }) {
  const rows = [...drawn].reverse().filter((basic) => month.byBasic[basic] > 0);
  return (
    <TooltipContent
      side="right"
      align="start"
      // Figma's card sits just off the bar's edge.
      sideOffset={4}
      className="flex min-w-44 flex-col gap-1 rounded-xl border-primary-disabled bg-surface p-2 text-label shadow-chart-popover"
    >
      {rows.map((basic) => (
        <span key={basic} className="flex items-center justify-between gap-4 text-xs/4">
          <span className="flex items-center gap-1.5 font-medium whitespace-nowrap text-label-secondary">
            <span
              aria-hidden
              className={cn("size-2 shrink-0 rounded-full", SAFETY_BASIC_META[basic].dotClass)}
            />
            {SAFETY_BASIC_META[basic].shortName}
          </span>
          <span className="font-semibold tabular-nums">{month.byBasic[basic]}</span>
        </span>
      ))}
    </TooltipContent>
  );
}

/** Heights of the loading columns — a calm, uneven row, not data. */
const SKELETON_BARS = [120, 90, 150, 110, 170, 130, 95, 160, 140, 105, 175, 125];

/** The chart while the summary loads: its title over the plot's frame with grey columns. */
export function PointsByMonthChartSkeleton() {
  return (
    <section aria-hidden className="flex flex-col gap-2">
      <h2 className="text-lg/6 font-semibold text-label">
        Points today, by month of the inspection
      </h2>
      <div className="flex h-[306px] items-end gap-2 overflow-hidden rounded-2xl border border-line p-4">
        {SKELETON_BARS.map((height, i) => (
          <div key={i} className="flex min-w-[54px] flex-1 flex-col items-center justify-end gap-1">
            <Skeleton className="w-full rounded-lg" style={{ height }} />
            <Skeleton className="h-3.5 w-8" />
          </div>
        ))}
      </div>
    </section>
  );
}
