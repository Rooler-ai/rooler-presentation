"use client";

import { StatTrendCard, type StatTrendCardProps } from "@/shared/ui";
import { monthTrend } from "@/shared/lib/analytics-windows";

import { useTruckFuelCardsQuery } from "../hooks/use-truck-fuel-analytics";

const money = (v: number): string =>
  Math.abs(v) >= 10_000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(2);

/**
 * Six-card strip atop the Fuel & Toll tab (Figma 1988:160589) on the
 * truck-fuel-cards analytics endpoint (BAC-319). All seven figures are live;
 * telematics-driven ones (Fuel Waste, Avg MPG, Utilization, idle hours) come
 * back `null` for fleets with no Motive/Samsara sync and render as `--`.
 * `cost_per_mile` includes tolls — this is the Fuel & Toll tab (BE deviation,
 * deliberate).
 */
export function TruckFuelTollKpis({ truckUuid }: { truckUuid: string }) {
  const { data, isLoading } = useTruckFuelCardsQuery(truckUuid);
  const current = data?.current ?? null;
  const previous = data?.previous ?? null;

  const value = (raw: number | null | undefined, fmt: (v: number) => string): string =>
    isLoading ? "—" : raw == null ? "--" : fmt(raw);

  const cards: StatTrendCardProps[] = [
    {
      label: "Fleet profit",
      valuePrefix: current?.fleet_profit == null ? undefined : "$",
      value: value(current?.fleet_profit, money),
      trend: monthTrend(current?.fleet_profit, previous?.fleet_profit),
    },
    {
      label: "Fuel Waste",
      value: value(current?.fuel_waste, (v) => String(Math.round(v))),
      valueUnit: current?.fuel_waste == null ? undefined : "%",
      trend: { label: "Idle & unnecessary fuel", direction: "none", tone: "negative" },
    },
    {
      label: "Avg MPG",
      value: value(current?.avg_mpg, (v) => v.toFixed(1)),
      trend: monthTrend(current?.avg_mpg, previous?.avg_mpg),
    },
    {
      label: "Cost per mile",
      valuePrefix: current?.cost_per_mile == null ? undefined : "$",
      value: value(current?.cost_per_mile, (v) => v.toFixed(2)),
      trend: monthTrend(current?.cost_per_mile, previous?.cost_per_mile),
    },
    {
      label: "Deadhead %",
      value: value(current?.deadhead_pct, (v) => v.toFixed(1)),
      valueUnit: current?.deadhead_pct == null ? undefined : "%",
      // The design pins the target instead of a trend; the tone answers it.
      trend: {
        label: "Target < 10%",
        direction: "none",
        tone:
          current?.deadhead_pct == null
            ? "muted"
            : current.deadhead_pct > 10
              ? "negative"
              : "positive",
      },
    },
    {
      label: "Utilization",
      value: value(current?.utilization, (v) => String(Math.round(v))),
      valueUnit: current?.utilization == null ? undefined : "%",
      trend:
        current?.idle_hours == null
          ? monthTrend(current?.utilization, previous?.utilization)
          : {
              label: `Idle hours ${Math.round(current.idle_hours)}h`,
              direction: "none",
              tone: "muted",
            },
    },
  ];

  return (
    // Sized by the column, not the viewport — the tab's right rail makes
    // viewport breakpoints lie about the width the cards actually get.
    <div className="@container bg-surface p-3">
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-6">
        {cards.map((stat) => (
          <StatTrendCard key={stat.label} {...stat} />
        ))}
      </div>
    </div>
  );
}
