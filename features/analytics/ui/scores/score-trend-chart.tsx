"use client";

import { useState, type ComponentProps } from "react";
import { format } from "date-fns";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import type { ScoreTrendPoint } from "@/shared/api/generated/models";
import { parseIsoDate } from "@/shared/lib/format";
import { HintedLabel, SegmentedControl } from "@/shared/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/components/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";

import { mapByCompany } from "../../api/by-company";
import { useScoreTrendQuery } from "../../hooks/use-scores-analytics";
import { analyticsReportErrorMessage } from "../../lib/report-error";
import {
  formatScore,
  formatScoreChange,
  isGrainLocked,
  notEnoughMessage,
  SCORE_METRIC_SUBJECT,
  trendChartPoints,
  trendRangeChange,
} from "../../lib/scores";
import type { ScoreGrain, ScoreMetric } from "../../model/scores";
import type { AnalyticsPeriod } from "../../model/types";
import { ByCompanyTable, type ByCompanyColumn } from "../by-company-table";
import { ChartBoundary } from "../chart-boundary";
import { SCORES_NOT_YET_TEXT } from "./scores-not-yet";

const TITLE = "Trend";
const CHART_HEIGHT = "h-[240px]";

const chartConfig = {
  mean: { label: "Average score", color: "var(--chart-1)" },
} satisfies ChartConfig;

const GRAIN_OPTIONS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
] as const satisfies readonly { value: ScoreGrain; label: string }[];

const TICK_FORMAT: Record<ScoreGrain, string> = {
  day: "MMM d",
  week: "MMM d",
  month: "MMM yyyy",
};

const periodTick = (period: string, grain: ScoreGrain): string => {
  const date = parseIsoDate(period);
  return date ? format(date, TICK_FORMAT[grain]) : period;
};

const TREND_BY_COMPANY_COLUMNS: ByCompanyColumn<ScoreTrendPoint[]>[] = [
  {
    id: "latest",
    header: "Latest average",
    cell: (points) => formatScore(trendRangeChange(points).latest?.mean),
  },
  {
    id: "change",
    header: "Change over the chart",
    cell: (points) => formatScoreChange(trendRangeChange(points).change),
  },
];

function ScoreTrendChartContent({
  metric,
  period,
}: {
  metric: ScoreMetric;
  period: AnalyticsPeriod;
}) {
  const [pickedGrain, setGrain] = useState<ScoreGrain>("week");
  const locked = isGrainLocked(metric);
  const grain: ScoreGrain = locked ? "month" : pickedGrain;
  const { data, isPending, isError, error, refetch } = useScoreTrendQuery(metric, grain, period);
  const subject = SCORE_METRIC_SUBJECT[metric];

  const points = trendChartPoints(data?.points ?? []).map((point) => ({
    ...point,
    tick: periodTick(point.period, grain),
  }));
  const hasMean = points.some((point) => point.mean !== null);

  return (
    <Card className="h-full rounded-xl">
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle>{TITLE}</CardTitle>
          <HintedLabel hint="The average score at the end of each day, week or month. A gap means fewer than 5 were scored then, not a score of zero.">
            Average score over time
          </HintedLabel>
        </div>
        {locked ? (
          <span className="text-xs text-label-tertiary">By month (hires are grouped monthly)</span>
        ) : (
          <SegmentedControl
            size="xs"
            ariaLabel="Group the trend by"
            value={grain}
            onValueChange={setGrain}
            options={GRAIN_OPTIONS}
          />
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {isPending ? (
          <Skeleton className={`w-full ${CHART_HEIGHT}`} />
        ) : isError ? (
          <CompactErrorFallback
            message={analyticsReportErrorMessage(error)}
            onRetry={() => void refetch()}
            className="items-start [&>span]:overflow-visible [&>span]:whitespace-normal"
          />
        ) : !points.length ? (
          <p className="text-sm text-label-secondary">{SCORES_NOT_YET_TEXT}</p>
        ) : !hasMean ? (
          <p className="text-sm text-label-secondary">
            {notEnoughMessage(subject)}. The line appears once at least 5 {subject} are scored in a
            period.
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
              <YAxis
                domain={[0, 100]}
                width={32}
                tickLine={false}
                axisLine={false}
                tickMargin={4}
              />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              {/* connectNulls stays off: a period under 5 scored is a gap, never a dip to 0. */}
              <Line
                dataKey="mean"
                type="monotone"
                stroke="var(--color-mean)"
                strokeWidth={2}
                connectNulls={false}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ChartContainer>
        )}
        {data ? (
          <ByCompanyTable
            rows={mapByCompany(data.by_company, (entry) => entry.points)}
            columns={TREND_BY_COMPANY_COLUMNS}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

/** Boundary per widget (F068) — a render crash swaps in a same-height card. */
export default function ScoreTrendChart(props: ComponentProps<typeof ScoreTrendChartContent>) {
  return (
    <ChartBoundary name="score-trend-chart-render" title={TITLE} chartClassName={CHART_HEIGHT}>
      <ScoreTrendChartContent {...props} />
    </ChartBoundary>
  );
}
