"use client";

import type { TelematicsRead } from "@/shared/api/generated/models";
import { StatTrendCard, type StatTrendCardProps } from "@/shared/ui";

import { trendPct, useTruckSummaryCardsQuery } from "../../../hooks/use-truck-analytics";
import { fmtInt } from "@/shared/lib/telemetry-format";

/** 28px figure against the shared card's 32px default, as on the HR strip. */
const FIGURE = "text-[28px]/10";

/** 6.7549 → "6.8" — fuel economy keeps one decimal. */
const mpgFmt = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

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
 * Six-card stats strip atop the truck Main tab (Figma 1686:123613), on the
 * truck-summary-cards analytics endpoint (BAC-306): current calendar month,
 * captions vs the previous one. Current mileage reads the real telematics
 * odometer.
 */
export function TruckStatCards({
  truckUuid,
  telematics,
}: {
  truckUuid: string;
  telematics: TelematicsRead | null | undefined;
}) {
  const { data, isLoading } = useTruckSummaryCardsQuery(truckUuid);
  const current = data?.current ?? null;
  const previous = data?.previous ?? null;

  const odometer = telematics?.odometer;
  const mpg = current?.fuel_economy_mpg;
  const maintenanceCost = current?.maintenance_cost;

  const money = (value: number | null | undefined): { value: string; valuePrefix?: string } => ({
    valuePrefix: isLoading || value == null ? undefined : "$",
    value: isLoading ? "—" : value == null ? "--" : fmtInt(value),
  });

  const cards: StatTrendCardProps[] = [
    {
      // Figure stays on telematics — analytics' `current_mileage` is not
      // populated yet; its windows still feed the caption for when it is.
      label: "Current mileage",
      value: odometer == null ? "--" : fmtInt(odometer),
      valueUnit: odometer == null ? undefined : " mi",
      trend: monthTrend(current?.current_mileage, previous?.current_mileage),
    },
    {
      label: "Fuel economy",
      value: isLoading ? "—" : mpg == null ? "--" : mpgFmt.format(mpg),
      valueUnit: mpg == null ? undefined : " mpg",
      trend: monthTrend(mpg, previous?.fuel_economy_mpg),
    },
    {
      label: "Fuel cost",
      ...money(current?.fuel_cost),
      trend: monthTrend(current?.fuel_cost, previous?.fuel_cost),
    },
    {
      label: "Toll cost",
      ...money(current?.toll_cost),
      trend: monthTrend(current?.toll_cost, previous?.toll_cost),
    },
    {
      label: "Loads completed",
      value: isLoading
        ? "—"
        : current?.loads_completed == null
          ? "--"
          : fmtInt(current.loads_completed),
      trend: monthTrend(current?.loads_completed, previous?.loads_completed),
    },
    {
      // A cost figure — the design paints it red while money was spent.
      label: "Maintenance",
      ...money(maintenanceCost),
      trend: monthTrend(maintenanceCost, previous?.maintenance_cost),
      tone: maintenanceCost != null && maintenanceCost > 0 ? "negative" : "default",
    },
  ];

  return (
    // Sized by the column, not the viewport — the page's sidebar makes
    // viewport breakpoints lie about the available width.
    <div className="@container bg-surface p-3">
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-6">
        {cards.map((stat) => (
          <StatTrendCard key={stat.label} valueClassName={FIGURE} {...stat} />
        ))}
      </div>
    </div>
  );
}
