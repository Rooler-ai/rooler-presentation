"use client";

import type { ClaimKpiCards } from "@/features/claims";
import { StatTrendCard } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

export type VehicleClaimsKpisProps = {
  stats: ClaimKpiCards;
  isLoading?: boolean;
};

/**
 * The three-card summary strip atop the Claims tab (Figma 2044:168623). The
 * cards hold their 200px design width instead of stretching — the strip is a
 * fixed read-out, not a layout that fills the tab — and fall to two columns
 * when the column itself gets narrow.
 */
export function VehicleClaimsKpis({ stats, isLoading = false }: VehicleClaimsKpisProps) {
  return (
    // Sized by the column, not the viewport — the tab is the only thing that
    // knows how wide these cards actually get.
    <div className="@container bg-surface p-3">
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-[repeat(3,minmax(0,200px))]">
        {isLoading
          ? stats.map((stat) => <Skeleton key={stat.label} className="h-[128px] rounded-2xl" />)
          : stats.map((stat) => <StatTrendCard key={stat.label} {...stat} />)}
      </div>
    </div>
  );
}
