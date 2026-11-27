"use client";

import { StatTrendCard } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import type { SafetyKpiCards } from "../model/safety-kpis";

export type DriverSafetyKpisProps = {
  stats: SafetyKpiCards;
  isLoading?: boolean;
};

/**
 * The four-card summary strip atop the Safety tab (Figma 1578:116503). The cards
 * hold their 200px design width instead of stretching — the strip is a fixed
 * read-out, not a layout that fills the tab — and fall to two columns when the
 * column itself gets narrow.
 */
export function DriverSafetyKpis({ stats, isLoading = false }: DriverSafetyKpisProps) {
  return (
    // Sized by the column, not the viewport — the tab is the only thing that
    // knows how wide these cards actually get.
    <div className="@container bg-surface p-3">
      <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-[repeat(4,minmax(0,200px))]">
        {isLoading
          ? stats.map((stat) => <Skeleton key={stat.label} className="h-[128px] rounded-2xl" />)
          : stats.map((stat) => <StatTrendCard key={stat.label} {...stat} />)}
      </div>
    </div>
  );
}
