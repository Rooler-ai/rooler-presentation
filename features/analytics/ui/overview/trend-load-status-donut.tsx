"use client";

import { useMemo } from "react";
import { Label, Pie, PieChart } from "recharts";

import { Card, CardContent, CardHeader } from "@/shared/ui/components/card";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { formatMoney } from "@/shared/lib/format";
import type { LoadStatusShare } from "../../api/overview-trends";
import { formatAnalyticsPeriodLabel } from "../../hooks/use-analytics";
import { useLoadStatusDistributionQuery } from "../../hooks/use-overview-trends";
import type { AnalyticsPeriod } from "../../model/types";
import { TooltipRow } from "../chart-format";
import type { ComponentProps } from "react";

import { ChartBoundary } from "../chart-boundary";
import { ReportErrorFallback } from "../report-error-fallback";

/**
 * Same lifecycle palette `loads-by-status-chart.tsx` uses: terminal-good is
 * green, cancelled red, dispatched the brand blue; unassigned/upcoming are
 * the neutral "no status yet".
 */
const STATUS_COLORS: Record<string, string> = {
  unassigned: "var(--label-tertiary)",
  upcoming: "var(--label-tertiary)",
  assigned: "var(--chart-3)",
  dispatched: "var(--chart-1)",
  enroute: "var(--chart-4)",
  completed: "var(--chart-2)",
  cancelled: "var(--chart-5)",
};

/** Statuses outside the known lifecycle cycle through the categorical steps. */
const FALLBACK_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

type Slice = LoadStatusShare & { fill: string };

function StatusTooltip({ active, payload }: { active?: boolean; payload?: { payload?: Slice }[] }) {
  const slice = payload?.[0]?.payload;
  if (!active || !slice) return null;
  return (
    <div className="grid min-w-[10rem] gap-1.5 rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <span className="flex items-center gap-1.5 font-medium text-foreground">
        <span className="size-2.5 rounded-[2px]" style={{ backgroundColor: slice.fill }} />
        {slice.label}
      </span>
      <TooltipRow label="Loads" value={slice.count.toLocaleString()} />
      <TooltipRow
        label="Share"
        value={slice.sharePct === null ? "—" : `${slice.sharePct.toFixed(1)}%`}
      />
      <TooltipRow label="Revenue" value={formatMoney(slice.revenue)} />
    </div>
  );
}

/**
 * Load portfolio: donut of loads per status with the total in the center and
 * a status / count / share list underneath (the mock's legend layout).
 */
function TrendLoadStatusDonutContent({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useLoadStatusDistributionQuery(period);

  const slices = useMemo((): Slice[] => {
    let fallback = 0;
    return (data ?? []).map((share) => ({
      ...share,
      fill:
        STATUS_COLORS[share.status] ??
        FALLBACK_COLORS[fallback++ % FALLBACK_COLORS.length] ??
        "var(--chart-1)",
    }));
  }, [data]);

  const chartConfig = useMemo(
    (): ChartConfig =>
      Object.fromEntries(slices.map((s) => [s.status, { label: s.label, color: s.fill }])),
    [slices],
  );

  const totalLoads = slices.reduce((sum, s) => sum + s.count, 0);

  /** Backend share when measured; otherwise the trivial count share. */
  const sharePct = (slice: Slice): string => {
    if (slice.sharePct !== null) return `${Math.round(slice.sharePct)}%`;
    return totalLoads > 0 ? `${Math.round((slice.count / totalLoads) * 100)}%` : "—";
  };

  return (
    <Card className="h-full rounded-xl">
      <CardHeader className="space-y-0.5">
        <h3 className="text-[15px] font-semibold text-label">Load portfolio</h3>
        <p className="text-xs text-label-tertiary">
          {totalLoads > 0
            ? `${totalLoads.toLocaleString()} loads by status`
            : formatAnalyticsPeriodLabel(period)}
        </p>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-[260px] w-full" />
        ) : isError && data === undefined ? (
          <ReportErrorFallback error={error} onRetry={() => void refetch()} />
        ) : totalLoads === 0 ? (
          <div className="flex h-[260px] items-center justify-center text-sm text-label-secondary">
            No loads this period.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <ChartContainer config={chartConfig} className="mx-auto aspect-auto h-[170px] w-full">
              <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                <ChartTooltip cursor={false} content={<StatusTooltip />} />
                <Pie
                  data={slices}
                  dataKey="count"
                  nameKey="status"
                  innerRadius={56}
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
                            y={(viewBox.cy ?? 0) - 4}
                            className="fill-foreground text-2xl font-semibold"
                          >
                            {totalLoads.toLocaleString()}
                          </tspan>
                          <tspan
                            x={viewBox.cx}
                            y={(viewBox.cy ?? 0) + 16}
                            className="fill-muted-foreground text-xs"
                          >
                            loads
                          </tspan>
                        </text>
                      );
                    }}
                  />
                </Pie>
              </PieChart>
            </ChartContainer>
            <div className="flex flex-col gap-1.5 text-xs text-label-secondary">
              {slices.map((slice) => (
                <div key={slice.status} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="size-2 rounded-[2px]"
                      style={{ backgroundColor: slice.fill }}
                    />
                    {slice.label}
                  </span>
                  <span className="tabular-nums">
                    <b className="font-semibold text-label">{slice.count.toLocaleString()}</b> ·{" "}
                    {sharePct(slice)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function TrendLoadStatusDonut(
  props: ComponentProps<typeof TrendLoadStatusDonutContent>,
) {
  return (
    <ChartBoundary
      name="trend-load-status-donut-render"
      title="Load portfolio"
      chartClassName="h-[260px]"
    >
      <TrendLoadStatusDonutContent {...props} />
    </ChartBoundary>
  );
}
