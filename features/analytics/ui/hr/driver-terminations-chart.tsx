"use client";

import type { ComponentProps } from "react";
import { format } from "date-fns";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { parseIsoDate } from "@/shared/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { HintedLabel } from "@/shared/ui";

import { useDriverTerminationsQuery } from "../../hooks/use-hr-analytics";
import { analyticsReportErrorMessage } from "../../lib/report-error";
import type { AnalyticsPeriod } from "../../model/types";
import { ChartBoundary } from "../chart-boundary";

const chartConfig = {
  count: { label: "Terminations", color: "var(--chart-5)" },
} satisfies ChartConfig;

const CHART_HEIGHT = "h-[240px]";

function DriverTerminationsChartContent({ period }: { period: AnalyticsPeriod }) {
  const { data, isPending, isError, error, refetch } = useDriverTerminationsQuery(period);

  // The endpoint is already one point per month, so the only mapping is a
  // readable tick — no bucketing rule applies here.
  const points = (data ?? []).map((point) => {
    const month = parseIsoDate(point.period);
    return { ...point, tick: month ? format(month, "MMM yyyy") : point.period };
  });

  return (
    <Card className="h-full rounded-xl">
      <CardHeader>
        <CardTitle>Driver terminations</CardTitle>
        <HintedLabel hint="Contracts that were actively ended. A contract that simply ran out (expired) is not counted, and neither is an offboarding workflow that was skipped or cancelled — this tracks the termination itself.">
          Ended contracts, by month
        </HintedLabel>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className={`w-full ${CHART_HEIGHT}`} />
        ) : isError ? (
          <CompactErrorFallback
            message={analyticsReportErrorMessage(error)}
            onRetry={() => void refetch()}
            className="items-start [&>span]:overflow-visible [&>span]:whitespace-normal"
          />
        ) : !points.length ? (
          <p className="text-sm text-label-secondary">
            No contracts were terminated in this period.
          </p>
        ) : (
          <ChartContainer config={chartConfig} className={`w-full aspect-auto ${CHART_HEIGHT}`}>
            <LineChart data={points} margin={{ left: 12, right: 12 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="tick"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={16}
              />
              {/* Head counts are whole people — a fractional tick would be a lie. */}
              <YAxis
                allowDecimals={false}
                width={28}
                tickLine={false}
                axisLine={false}
                tickMargin={4}
              />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Line
                dataKey="count"
                type="monotone"
                stroke="var(--color-count)"
                strokeWidth={2}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function DriverTerminationsChart(
  props: ComponentProps<typeof DriverTerminationsChartContent>,
) {
  return (
    <ChartBoundary
      name="driver-terminations-chart-render"
      title="Driver terminations"
      chartClassName={CHART_HEIGHT}
    >
      <DriverTerminationsChartContent {...props} />
    </ChartBoundary>
  );
}
