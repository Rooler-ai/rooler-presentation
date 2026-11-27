"use client";

import { cn } from "@/shared/lib/cn";

import { NO_TARGETS_HINT, type WeekTargets } from "../../model/week-targets";
import { signedMoney } from "./spreadsheet-week-view.shared";

/** The week view's Totals column (Figma 4984:78894). */
export const WEEK_TOTALS_COL = 160;
/** The week view's Reach / Balance column. */
export const WEEK_REACH_COL = 140;

export interface WeekTotalsCellsProps {
  /** The driver's week gross and miles — the backend's totals, never a sum of rendered cards. */
  revenue: number;
  miles: number;
  /**
   * The company's weekly gross target and target rate per mile (gross-board
   * settings) — `useWeekTargets()`; `null` under several companies with none
   * chosen, when Reach / Balance show "—" instead of a figure.
   */
  targets: WeekTargets | null;
  totalsWidth?: number;
  reachWidth?: number;
}

/**
 * A driver's week in numbers, the two cells at the end of a week row: Totals
 * ($/mile, miles, gross) and Reach / Balance (gross against the weekly target,
 * and against miles × the target rate). The calendar pins them to the right;
 * the Live Board's Merged Board scrolls to them past the days.
 */
export function WeekTotalsCells({
  revenue,
  miles,
  targets,
  totalsWidth = WEEK_TOTALS_COL,
  reachWidth = WEEK_REACH_COL,
}: WeekTotalsCellsProps) {
  const ratePerMile = miles > 0 ? revenue / miles : 0;

  return (
    <>
      <div
        className="flex shrink-0 flex-col justify-center border-r border-line px-3 py-2 text-xs leading-[18px] font-medium text-label-tertiary"
        style={{ width: totalsWidth }}
      >
        <div className="flex items-center justify-between gap-2">
          <span>$/Mile:</span>
          <span>${ratePerMile.toFixed(2)}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Miles:</span>
          <span>{miles.toLocaleString()}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Gross:</span>
          <span className="truncate font-semibold text-label">${revenue.toLocaleString()}</span>
        </div>
      </div>
      <ReachBalanceCell revenue={revenue} miles={miles} targets={targets} width={reachWidth} />
    </>
  );
}

/** Reach over Balance; without targets two "—" that say why on hover. */
function ReachBalanceCell({
  revenue,
  miles,
  targets,
  width,
}: {
  revenue: number;
  miles: number;
  targets: WeekTargets | null;
  width: number;
}) {
  const cellClass =
    "flex shrink-0 flex-col justify-center gap-1.5 px-3 py-2 text-sm leading-5 tabular-nums";

  if (!targets) {
    return (
      <div
        className={cn(cellClass, "text-label-tertiary")}
        style={{ width }}
        title={NO_TARGETS_HINT}
        aria-label={NO_TARGETS_HINT}
      >
        <span className="font-semibold">—</span>
        <span className="font-medium">—</span>
      </div>
    );
  }

  const planReach = revenue - targets.grossTarget;
  const balance = revenue - miles * targets.rpmTarget;
  return (
    <div
      className={cellClass}
      style={{ width }}
      title={`Reach: gross − $${targets.grossTarget.toLocaleString()} target · Balance: gross − miles × $${targets.rpmTarget}`}
    >
      <span
        className={cn(
          "truncate font-semibold",
          planReach >= 0 ? "text-accent-green" : "text-accent-red",
        )}
      >
        {signedMoney(planReach)}
      </span>
      <span className="truncate font-medium text-label">{signedMoney(balance)}</span>
    </div>
  );
}
