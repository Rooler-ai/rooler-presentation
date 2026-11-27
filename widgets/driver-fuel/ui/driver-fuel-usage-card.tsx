"use client";

import { FuelUsageCard } from "@/entities/fuel";

import { useDriverFuelUsageQuery } from "../hooks/use-driver-fuel-analytics";

/**
 * "Fuel usage" card of the driver Fuel tab (Figma 1535:110594) — the shared
 * donut card wired to this driver's used/wasted split.
 */
export function DriverFuelUsageCard({ driverUuid }: { driverUuid: string }) {
  const { data, isLoading } = useDriverFuelUsageQuery(driverUuid);

  return (
    <FuelUsageCard
      usedPct={data?.used_pct ?? 0}
      wastedPct={data?.wasted_pct ?? 0}
      isLoading={isLoading}
    />
  );
}
