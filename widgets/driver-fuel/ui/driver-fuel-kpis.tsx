"use client";

import { StatTrendCard, type StatTrendCardProps } from "@/shared/ui";
import { monthTrend } from "@/shared/lib/analytics-windows";

import { useDriverFuelCardsQuery } from "../hooks/use-driver-fuel-analytics";
import { FUEL_KPIS_PENDING_MOCK } from "../model/driver-fuel-mocks";

/**
 * Six-card strip atop the Fuel tab (Figma 1483:110303) on the
 * driver-fuel-cards analytics endpoint. Fleet profit and Deadhead % stay
 * mocked — the endpoint carries no such figures yet (BAC-311); Fuel Waste and
 * Avg MPG keep the design's explanatory captions, Utilization trades the
 * design's "Idle hours 42h" (no idle-hours data either) for an honest month
 * trend.
 */
export function DriverFuelKpis({ driverUuid }: { driverUuid: string }) {
  const { data, isLoading } = useDriverFuelCardsQuery(driverUuid);
  const current = data?.current ?? null;
  const previous = data?.previous ?? null;

  const value = (raw: number | null | undefined, fmt: (v: number) => string): string =>
    isLoading ? "—" : raw == null ? "--" : fmt(raw);

  const cards: StatTrendCardProps[] = [
    FUEL_KPIS_PENDING_MOCK[0]!,
    {
      label: "Fuel Waste",
      value: value(current?.fuel_waste, (v) => String(Math.round(v))),
      valueUnit: current?.fuel_waste == null ? undefined : "%",
      trend: { label: "Idle & unnecessary fuel", direction: "none", tone: "negative" },
    },
    {
      label: "Avg MPG",
      value: value(current?.avg_mpg, (v) => v.toFixed(1)),
      trend: { label: "Fleet average", direction: "none", tone: "muted" },
    },
    {
      label: "Cost per mile",
      valuePrefix: current?.cost_per_mile == null ? undefined : "$",
      value: value(current?.cost_per_mile, (v) => v.toFixed(2)),
      trend: monthTrend(current?.cost_per_mile, previous?.cost_per_mile),
    },
    FUEL_KPIS_PENDING_MOCK[1]!,
    {
      label: "Utilization",
      value: value(current?.utilization, (v) => String(Math.round(v))),
      valueUnit: current?.utilization == null ? undefined : "%",
      trend: monthTrend(current?.utilization, previous?.utilization),
    },
  ];

  return (
    // Sized by the column, not the viewport — the tab's right rail makes viewport
    // breakpoints lie about the width the cards actually get.
    <div className="@container bg-surface p-3">
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-6">
        {cards.map((stat) => (
          <StatTrendCard key={stat.label} {...stat} />
        ))}
      </div>
    </div>
  );
}
