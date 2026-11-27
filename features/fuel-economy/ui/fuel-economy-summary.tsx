"use client";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";

import {
  LOW_DEF_PCT,
  LOW_FUEL_PCT,
  MPG_GAP_THRESHOLD_PCT,
  formatMpg,
  formatWhole,
  type FleetSummary,
} from "../model/fuel-economy";

export type FuelEconomySummaryProps = {
  summary: FleetSummary | null | undefined;
  isLoading: boolean;
  lowFuelOnly: boolean;
  lowDefOnly: boolean;
  gapOnly: boolean;
  onLowFuelOnly: (next: boolean) => void;
  onLowDefOnly: (next: boolean) => void;
  onGapOnly: (next: boolean) => void;
};

const cardClass = "flex min-w-0 flex-col gap-1 rounded-2xl border border-line bg-surface p-3";

/** A count that is also a filter: pressing it keeps only those trucks, pressing again lets go. */
function FilterCard({
  label,
  count,
  note,
  pressed,
  onPressedChange,
}: {
  label: string;
  count: number;
  note: string;
  pressed: boolean;
  onPressedChange: (next: boolean) => void;
}) {
  const alarming = count > 0;
  return (
    <button
      type="button"
      aria-pressed={pressed}
      // Nothing to narrow to — but a pressed card must still let go.
      disabled={!alarming && !pressed}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        cardClass,
        "cursor-pointer text-left outline-2 -outline-offset-2 transition-colors focus-visible:outline-ring disabled:cursor-default",
        pressed ? "bg-primary/5 outline-primary" : "outline-transparent hover:bg-surface-secondary",
      )}
    >
      <span className="text-sm/5 font-medium text-label-secondary">{label}</span>
      <span
        className={cn(
          "text-2xl/7 font-semibold tabular-nums",
          alarming ? "text-accent-red" : "text-label",
        )}
      >
        {count}
        <span className="ml-1.5 text-sm/5 font-medium text-label-secondary">
          {count === 1 ? "truck" : "trucks"}
        </span>
      </span>
      <span className="truncate text-xs/4 text-label-tertiary">
        {pressed ? "Showing only these — press to show all" : note}
      </span>
    </button>
  );
}

/**
 * The fleet at a glance, over the table: the average MPG, then the three
 * alarms — low on fuel, low on DEF, fuel bought that was not burned — each a
 * count that filters the table when pressed, and how many trucks have no tank
 * size (the reason their range is empty). The counts cover every truck the
 * period, status, source and search match, not the loaded pages.
 */
export function FuelEconomySummary({
  summary,
  isLoading,
  lowFuelOnly,
  lowDefOnly,
  gapOnly,
  onLowFuelOnly,
  onLowDefOnly,
  onGapOnly,
}: FuelEconomySummaryProps) {
  if (!summary) {
    if (!isLoading) return null;
    return (
      <div className="grid shrink-0 grid-cols-2 gap-2 pt-3 lg:grid-cols-5" aria-hidden>
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className={cardClass}>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-6 w-16" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>
    );
  }

  const avg = formatMpg(summary.fleetAvgMpg);

  return (
    <div className="grid shrink-0 grid-cols-2 gap-2 pt-3 lg:grid-cols-5">
      <div className={cardClass}>
        <span className="text-sm/5 font-medium text-label-secondary">Fleet average</span>
        <span
          className={cn(
            "text-2xl/7 font-semibold tabular-nums",
            avg ? "text-label" : "text-label-tertiary",
          )}
        >
          {avg ?? "—"}
          {avg ? (
            <span className="ml-1.5 text-sm/5 font-medium text-label-secondary">MPG</span>
          ) : null}
        </span>
        <span className="truncate text-xs/4 text-label-tertiary">
          {formatWhole(summary.trucks)} {summary.trucks === 1 ? "truck" : "trucks"}
        </span>
      </div>
      <FilterCard
        label="Low on fuel"
        count={summary.lowFuel}
        note={`Tank at ${LOW_FUEL_PCT}% or under`}
        pressed={lowFuelOnly}
        onPressedChange={onLowFuelOnly}
      />
      <FilterCard
        label="Low on DEF"
        count={summary.lowDef}
        note={`DEF at ${LOW_DEF_PCT}% or under`}
        pressed={lowDefOnly}
        onPressedChange={onLowDefOnly}
      />
      <FilterCard
        label="Fuel bought, not burned"
        count={summary.overGap}
        note={
          summary.overGap > 0
            ? `About ${formatWhole(summary.unaccountedGallons)} gal — cards ${MPG_GAP_THRESHOLD_PCT}%+ under the ELD`
            : `Cards ${MPG_GAP_THRESHOLD_PCT}%+ under the ELD, of ${summary.compared} compared`
        }
        pressed={gapOnly}
        onPressedChange={onGapOnly}
      />
      <div className={cardClass}>
        <span className="text-sm/5 font-medium text-label-secondary">No tank size</span>
        <span className="text-2xl/7 font-semibold text-label tabular-nums">
          {summary.withoutTank}
          <span className="ml-1.5 text-sm/5 font-medium text-label-secondary">
            {summary.withoutTank === 1 ? "truck" : "trucks"}
          </span>
        </span>
        <span className="truncate text-xs/4 text-label-tertiary">
          Range can’t be worked out — set it on the truck
        </span>
      </div>
    </div>
  );
}
