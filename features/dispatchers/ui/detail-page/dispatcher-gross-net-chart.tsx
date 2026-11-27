"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { formatDate, formatMoney, formatMoneyCompact } from "@/shared/lib/format";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";

import { useDispatcherDailyGross } from "../../hooks/use-dispatcher-daily-gross";
import type { DispatcherDailyPoint } from "../../model/daily";
import type { DispatcherPeriod } from "../../model/period";

/** The two series of the design's legend, in its order and colours. */
const chartConfig = {
  gross: { label: "Gross", color: "var(--chart-1)" },
  net: { label: "Net", color: "var(--chart-2)" },
} satisfies ChartConfig;

const SERIES = [chartConfig.gross, chartConfig.net];

/** The frame's chart box: 217px, 16px corners. */
const CHART_HEIGHT = "h-[217px]";

/**
 * "Gross & Net" section of the dispatcher detail page (Figma 3579:64950): two
 * daily lines across the reporting month, from
 * `GET /dispatchers/{uuid}/daily-gross` (BAC-429 item 2) — every day of the
 * month, zeros where nothing ran, the days still to come left off. Net is the
 * backend's (gross − driver pay). A load counts on its pickup date, so the
 * lines' sum can differ from the strip's Total Gross at the month's edges (the
 * board's week rule); not derived from the board's events for the same reason.
 */
export function DispatcherGrossNetChart({
  dispatcherUuid,
  period,
}: {
  dispatcherUuid: string;
  period: DispatcherPeriod;
}) {
  return (
    <section className="flex flex-col gap-3 border-t border-line bg-surface p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg/6 font-semibold text-label">Gross &amp; Net</h2>
        <div className="flex items-center gap-4">
          {SERIES.map((series) => (
            <span
              key={series.label}
              className="flex items-center gap-1.5 text-sm/5 font-medium text-label-secondary"
            >
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: series.color }}
                aria-hidden="true"
              />
              {series.label}
            </span>
          ))}
        </div>
      </div>

      {/* A render crash (a malformed point, a recharts internal) keeps its footprint and the rest of the page. */}
      <ReportingBoundary
        name="dispatcher-gross-net-chart"
        variant="compact"
        fallbackClassName={CHART_HEIGHT}
        tags={{ widget: "dispatcher-gross-net" }}
      >
        <GrossNetLines dispatcherUuid={dispatcherUuid} period={period} />
      </ReportingBoundary>
    </section>
  );
}

function GrossNetLines({
  dispatcherUuid,
  period,
}: {
  dispatcherUuid: string;
  period: DispatcherPeriod;
}) {
  const {
    data: points,
    isPending,
    isError,
    refetch,
  } = useDispatcherDailyGross(dispatcherUuid, period);

  if (isPending) return <Skeleton className={`w-full rounded-2xl ${CHART_HEIGHT}`} />;
  if (isError) {
    return (
      <CompactErrorFallback
        message="Couldn't load the daily gross and net."
        onRetry={() => void refetch()}
        className={`w-full ${CHART_HEIGHT}`}
      />
    );
  }
  if (!points?.length) {
    // A month that hasn't started: every day is still to come.
    return (
      <div
        className={`flex items-center justify-center rounded-2xl border border-dashed border-line px-6 text-center ${CHART_HEIGHT}`}
      >
        <p className="text-sm/5 text-label-secondary">No days of {period.label} have passed yet.</p>
      </div>
    );
  }

  return (
    <ChartContainer config={chartConfig} className={`aspect-auto w-full ${CHART_HEIGHT}`}>
      <AreaChart data={points} margin={{ top: 8, left: 0, right: 12 }}>
        <CartesianGrid vertical={false} />
        {/* The day of the month, every day the width allows (the frame shows all of them). */}
        <XAxis dataKey="tick" tickLine={false} axisLine={false} tickMargin={8} minTickGap={6} />
        <YAxis
          width={52}
          tickLine={false}
          axisLine={false}
          tickMargin={4}
          tickFormatter={(value: number) => formatMoneyCompact(value)}
        />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              labelFormatter={(_label, payload) => {
                const point = payload[0]?.payload as DispatcherDailyPoint | undefined;
                return point ? formatDate(point.day) : null;
              }}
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
        <defs>
          <linearGradient id="dispatcherFillGross" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-gross)" stopOpacity={0.5} />
            <stop offset="95%" stopColor="var(--color-gross)" stopOpacity={0.05} />
          </linearGradient>
          <linearGradient id="dispatcherFillNet" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-net)" stopOpacity={0.5} />
            <stop offset="95%" stopColor="var(--color-net)" stopOpacity={0.05} />
          </linearGradient>
        </defs>
        {/* "monotone", not "natural": that spline overshoots below zero between a spike and a $0 day. */}
        <Area
          dataKey="gross"
          type="monotone"
          fill="url(#dispatcherFillGross)"
          fillOpacity={0.4}
          stroke="var(--color-gross)"
          strokeWidth={2}
        />
        <Area
          dataKey="net"
          type="monotone"
          fill="url(#dispatcherFillNet)"
          fillOpacity={0.4}
          stroke="var(--color-net)"
          strokeWidth={2}
        />
      </AreaChart>
    </ChartContainer>
  );
}
