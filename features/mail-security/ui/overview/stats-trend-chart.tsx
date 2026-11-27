"use client";

import { useMemo } from "react";
import { format } from "date-fns";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  MAIL_SECURITY_FLAGGED_LEVELS,
  MAIL_SECURITY_LEVEL_LABELS,
  useMailSecurityStatsQuery,
} from "@/entities/mail-security";
import type { MailSecurityMailSecurityStatsScope } from "@/shared/api/generated/models";
import { parseIsoDate } from "@/shared/lib/format";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/ui/components/chart";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsSection } from "@/shared/ui/settings-page";

import { weeklyLevelSeries } from "../../lib/stats-series";

const TREND_WEEKS = 12;
const CHART_HEIGHT = "h-[240px]";

/** The level badge's hues — caution yellow, suspicious orange, malicious red. */
const chartConfig = {
  caution: { label: MAIL_SECURITY_LEVEL_LABELS.caution, color: "var(--accent-yellow)" },
  suspicious: { label: MAIL_SECURITY_LEVEL_LABELS.suspicious, color: "var(--accent-orange)" },
  malicious: { label: MAIL_SECURITY_LEVEL_LABELS.malicious, color: "var(--accent-red)" },
} satisfies ChartConfig;

const LEVEL_ORDER: readonly string[] = MAIL_SECURITY_FLAGGED_LEVELS;

const weekTick = (weekStart: string) => {
  const date = parseIsoDate(weekStart);
  return date ? format(date, "MMM d") : weekStart;
};

/** Flagged messages per week by level, the last 12 weeks (`GET /mail-security/stats`). */
export function StatsTrendChart({
  scope,
  className,
}: {
  scope: MailSecurityMailSecurityStatsScope;
  className?: string;
}) {
  const stats = useMailSecurityStatsQuery({ scope, weeks: TREND_WEEKS });
  const points = useMemo(() => weeklyLevelSeries(stats.data?.weeks), [stats.data?.weeks]);
  const anyFlagged = points.some((point) => point.flagged > 0);

  return (
    <SettingsSection
      title="Last 12 weeks"
      description="Flagged messages per week, by level."
      className={className}
      bodyClassName="flex-1 p-4"
    >
      {stats.isPending ? (
        <Skeleton className={`w-full ${CHART_HEIGHT}`} />
      ) : stats.isError ? (
        <CompactErrorFallback
          message="Couldn't load the weekly trend."
          onRetry={() => void stats.refetch()}
        />
      ) : !anyFlagged ? (
        <p className="text-sm text-label-secondary">
          Nothing was flagged in the last {TREND_WEEKS} weeks.
        </p>
      ) : (
        <ChartContainer config={chartConfig} className={`w-full aspect-auto ${CHART_HEIGHT}`}>
          <BarChart data={points} margin={{ left: 4, right: 4 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="weekStart"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={16}
              tickFormatter={weekTick}
            />
            {/* Messages are whole — a fractional tick would be a lie. */}
            <YAxis allowDecimals={false} width={32} tickLine={false} axisLine={false} />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => {
                    const weekStart = payload?.[0]?.payload?.weekStart;
                    return typeof weekStart === "string" ? `Week of ${weekTick(weekStart)}` : "";
                  }}
                />
              }
            />
            {/* Least to most severe, as the bars stack — not recharts' alphabetical default. */}
            <ChartLegend
              itemSorter={(item) => LEVEL_ORDER.indexOf(String(item.dataKey))}
              content={<ChartLegendContent />}
            />
            {MAIL_SECURITY_FLAGGED_LEVELS.map((level, index) => (
              <Bar
                key={level}
                dataKey={level}
                stackId="flagged"
                fill={`var(--color-${level})`}
                radius={index === MAIL_SECURITY_FLAGGED_LEVELS.length - 1 ? [4, 4, 0, 0] : 0}
                maxBarSize={36}
                // The counts are live and the page's width moves with the side panels:
                // an entry animation restarted on every re-layout is noise at best.
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ChartContainer>
      )}
    </SettingsSection>
  );
}
