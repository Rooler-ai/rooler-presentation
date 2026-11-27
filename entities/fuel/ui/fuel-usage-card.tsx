"use client";

import { FuelUsageDonut } from "./fuel-usage-donut.lazy";

/** One "● label" legend entry with a 12px dot in its series colour. */
function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="size-3 rounded-full" style={{ backgroundColor: color }} />
      <span className="text-sm font-medium text-label-secondary">{label}</span>
    </span>
  );
}

export type FuelUsageCardProps = {
  usedPct: number;
  wastedPct: number;
  isLoading?: boolean;
};

/**
 * "Fuel usage" card of a Fuel tab (Figma 1535:110594 driver / 1988:160630
 * truck): the title and the Used / Wasted legend on one header row, then the
 * donut inside a bordered box. Fed by props so each host owns its own source.
 */
export function FuelUsageCard({ usedPct, wastedPct, isLoading }: FuelUsageCardProps) {
  return (
    <section className="flex flex-col gap-2 bg-surface p-3">
      <div className="flex items-end justify-between">
        <h2 className="text-lg/6 font-semibold text-label">Fuel usage</h2>
        <div className="flex items-center gap-3">
          <LegendItem color="var(--chart-1)" label="Used" />
          <LegendItem color="var(--chart-5)" label="Wasted" />
        </div>
      </div>

      <div className="relative h-[308px] overflow-clip rounded-2xl border border-line">
        <FuelUsageDonut usedPct={usedPct} wastedPct={wastedPct} isLoading={isLoading} />
      </div>
    </section>
  );
}
