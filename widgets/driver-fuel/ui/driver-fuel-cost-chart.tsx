"use client";

import { parseISO } from "date-fns";

import { FuelTrendChart, type FuelTrendSeries } from "@/entities/fuel";

import { useDriverFuelCostEfficiencyQuery } from "../hooks/use-driver-fuel-analytics";

const weekLabel = (week: string): string =>
  parseISO(week).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Cost is the green band, efficiency the red one riding below it. */
const SERIES: FuelTrendSeries[] = [
  { key: "cost", label: "Cost", color: "var(--chart-1)" },
  { key: "efficiency", label: "Efficiency", color: "var(--chart-5)" },
];

/** Weekly cost-vs-efficiency trend of the driver Fuel tab (Figma 1535:111017). */
export function DriverFuelCostChart({ driverUuid }: { driverUuid: string }) {
  const { data } = useDriverFuelCostEfficiencyQuery(driverUuid);

  const points = (data ?? [])
    .filter((row) => row.week)
    .map((row) => ({
      x: weekLabel(row.week),
      cost: row.fuel_cost,
      // Telemetry: null means "no telematics data", not zero — keep the gap.
      efficiency: row.efficiency,
    }));

  return <FuelTrendChart series={SERIES} data={points} />;
}
