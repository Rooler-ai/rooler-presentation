"use client";

import { fmtInt } from "@/shared/lib/telemetry-format";
import { StatTrendCard } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useDispatcherGrossSummary } from "../../hooks/use-dispatcher-gross-summary";
import type { DispatcherPeriod } from "../../model/period";

/** 28px/40 figure — the Figma strip's size, against the shared card's 32px default. */
const FIGURE = "text-[28px]/10";

/** The strip's own "no value" — a figure that is absent, not zero. */
const DASH = "--";

/**
 * Six cards across, as in Figma — but only once the column is wide enough for
 * each label to stay on one line (`@6xl` ≈ 1152px, the design's 1255px column).
 * The column's width depends on the rail and the app sidebar, not the viewport,
 * so this is a container query: at 1512px with the sidebar open the column is
 * ~710px, where six cards would shred "Average weekly per truck" over three
 * lines.
 */
const STRIP = "@container border-b border-line bg-surface p-3";
const GRID = "grid grid-cols-2 gap-2 @2xl:grid-cols-3 @6xl:grid-cols-6";

const money = (value: number | null) =>
  value == null ? { value: DASH } : { value: fmtInt(Math.round(value)), valuePrefix: "$" };

/**
 * The summary strip atop the dispatcher detail page (Figma 3579:64886): Total
 * Gross, Average weekly per truck, Average Net per truck, Number of Drivers,
 * Total miles and ARP, all for the selected month — one
 * `GET /dispatchers/{uuid}/summary` (BAC-429). Net = gross − driver pay, the
 * backend's figure; "Number of Drivers" is the drivers currently assigned to
 * the dispatcher, not who ran a load in the month (the backend's decision).
 * A card shows `--` when the backend has no figure (no trucks, no payroll
 * line yet), never a zero it didn't send.
 */
export function DispatcherKpiStrip({
  dispatcherUuid,
  period,
}: {
  dispatcherUuid: string;
  period: DispatcherPeriod;
}) {
  const { summary, isLoading } = useDispatcherGrossSummary(dispatcherUuid, period);

  if (isLoading) {
    return (
      <div className={STRIP}>
        <div className={GRID}>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-[88px] rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={STRIP}>
      <div className={GRID}>
        <StatTrendCard
          label="Total Gross"
          labelClassName="truncate"
          valueClassName={FIGURE}
          {...money(summary.totalGross)}
        />
        <StatTrendCard
          label="Average weekly per truck"
          labelClassName="truncate"
          valueClassName={FIGURE}
          {...money(summary.avgWeeklyPerTruck)}
        />
        <StatTrendCard
          label="Average Net per truck"
          labelClassName="truncate"
          valueClassName={FIGURE}
          {...money(summary.avgNetPerTruck)}
        />
        <StatTrendCard
          label="Number of Drivers"
          labelClassName="truncate"
          valueClassName={FIGURE}
          value={summary.driverCount == null ? DASH : fmtInt(summary.driverCount)}
        />
        <StatTrendCard
          label="Total miles"
          labelClassName="truncate"
          valueClassName={FIGURE}
          value={summary.totalMiles == null ? DASH : fmtInt(Math.round(summary.totalMiles))}
          valueUnit={summary.totalMiles == null ? undefined : " mi"}
        />
        <StatTrendCard
          label="ARP"
          labelClassName="truncate"
          valueClassName={FIGURE}
          value={summary.rpm == null ? DASH : summary.rpm.toFixed(2)}
          valuePrefix={summary.rpm == null ? undefined : "$"}
        />
      </div>
    </div>
  );
}
