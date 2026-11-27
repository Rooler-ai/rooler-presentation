"use client";

import { StatTrendCard } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import type { InspectionKpiCards } from "../model/inspection-kpis";

export type VehicleInspectionKpisProps = {
  stats: InspectionKpiCards;
  isLoading?: boolean;
};

/**
 * The five-card summary strip atop the Inspections tab (Figma 1795:128461 for trucks, 2044:166672 for trailers).
 * The cards hold their design width instead of stretching — the strip is a
 * fixed read-out, not a layout that fills the tab — and fall to two columns
 * when the column itself gets narrow.
 */
export function VehicleInspectionKpis({ stats, isLoading = false }: VehicleInspectionKpisProps) {
  return (
    // Sized by the column, not the viewport — the tab is the only thing that
    // knows how wide these cards actually get.
    <div className="@container bg-surface p-3">
      <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-[repeat(5,minmax(0,200px))]">
        {isLoading
          ? stats.map((stat) => <Skeleton key={stat.label} className="h-[128px] rounded-2xl" />)
          : stats.map((stat) => <StatTrendCard key={stat.label} {...stat} />)}
      </div>
    </div>
  );
}
