"use client";

import { fmtInt } from "@/shared/lib/telemetry-format";
import { StatTrendCard, type StatTrendCardProps } from "@/shared/ui";

import { trendPct, useTrailerSummaryCardsQuery } from "../../../hooks/use-trailer-analytics";

/** 28px figure against the shared card's 32px default, as on the truck strip. */
const FIGURE = "text-[28px]/10";

/** "Up 3% vs last month" caption from the two month windows; muted when unknowable. */
const monthTrend = (
  current: number | null | undefined,
  previous: number | null | undefined,
): StatTrendCardProps["trend"] => {
  const pct = trendPct(current, previous);
  if (pct == null) {
    return { label: "No data for last month", direction: "none", tone: "muted" };
  }
  if (pct === 0) return { label: "Same as last month", direction: "none", tone: "muted" };
  return {
    label: `${pct > 0 ? "Up" : "Down"} ${Math.abs(pct)}% vs last month`,
    direction: pct > 0 ? "up" : "down",
    tone: pct > 0 ? "positive" : "negative",
  };
};

/**
 * Stats strip atop the trailer Main tab, on the trailer-summary-cards analytics
 * endpoint: current calendar month, captions vs the previous one.
 *
 * FIVE cards, not the six Figma draws. The design's strip was cloned from the
 * truck frame, and the endpoint settled what a trailer actually has:
 * `TrailerSummaryRow` carries miles, maintenance spend, safety (cases and
 * cost) and a balance — and no fuel or toll figures at all, since a trailer
 * burns neither. Those three cards had no data behind them and are gone rather
 * than dashed forever.
 */
export function TrailerStatCards({ trailerUuid }: { trailerUuid: string }) {
  const { data, isLoading } = useTrailerSummaryCardsQuery(trailerUuid);
  const current = data?.current ?? null;
  const previous = data?.previous ?? null;

  const money = (value: number | null | undefined): { value: string; valuePrefix?: string } => ({
    valuePrefix: isLoading || value == null ? undefined : "$",
    value: isLoading ? "—" : value == null ? "--" : fmtInt(value),
  });

  const maintenanceCost = current?.maintenance_cost;
  const safetyCost = current?.safety_cost;
  const balance = current?.overall_balance;

  const cards: StatTrendCardProps[] = [
    {
      label: "Total miles",
      value: isLoading ? "—" : current?.total_miles == null ? "--" : fmtInt(current.total_miles),
      valueUnit: current?.total_miles == null ? undefined : " mi",
      trend: monthTrend(current?.total_miles, previous?.total_miles),
    },
    {
      // A cost figure — the design paints it red while money was spent.
      label: "Maintenance",
      ...money(maintenanceCost),
      trend: monthTrend(maintenanceCost, previous?.maintenance_cost),
      tone: maintenanceCost != null && maintenanceCost > 0 ? "negative" : "default",
    },
    {
      label: "Safety cases",
      value: isLoading ? "—" : current?.safety_cases == null ? "--" : fmtInt(current.safety_cases),
      trend: monthTrend(current?.safety_cases, previous?.safety_cases),
    },
    {
      label: "Safety cost",
      ...money(safetyCost),
      trend: monthTrend(safetyCost, previous?.safety_cost),
      tone: safetyCost != null && safetyCost > 0 ? "negative" : "default",
    },
    {
      // The one card whose sign carries meaning rather than direction: money
      // owed reads red, money made reads plain.
      label: "Overall balance",
      ...money(balance),
      trend: monthTrend(balance, previous?.overall_balance),
      tone: balance != null && balance < 0 ? "negative" : "default",
    },
  ];

  return (
    // Sized by the column, not the viewport — the page's sidebar makes
    // viewport breakpoints lie about the available width.
    <div className="@container bg-surface p-3">
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5">
        {cards.map((stat) => (
          <StatTrendCard key={stat.label} valueClassName={FIGURE} {...stat} />
        ))}
      </div>
    </div>
  );
}
