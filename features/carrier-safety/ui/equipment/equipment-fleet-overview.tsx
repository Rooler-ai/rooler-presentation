"use client";

import type { ReactNode } from "react";

import type { CarrierEquipmentResponse, FleetRow, LabelCount } from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import { IconContainer, IconInfoCircle, IconRefreshCw, IconTruck01 } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { formatCount, formatPercent } from "../../lib";
import {
  decodePendingNote,
  formatAgeYears,
  hasOtherFleetFigures,
  rankBreakdown,
  scanCaption,
} from "./equipment-format";

export interface EquipmentFleetOverviewProps {
  data: CarrierEquipmentResponse;
  /** Re-reads the list so VINs vPIC hadn't decoded yet fill in. */
  onRefresh: () => void;
  refreshing: boolean;
}

/**
 * §9 overview: power units and trailers, reported on the MCS-150 vs observed on
 * inspections, average age over the decoded VINs, then the decoded breakdowns.
 */
export function EquipmentFleetOverview({
  data,
  onRefresh,
  refreshing,
}: EquipmentFleetOverviewProps) {
  // `fleet` is the v2 shape; the top-level counts are what every response has.
  const powerUnits: FleetRow = data.fleet?.power_units ?? { observed: data.power_units };
  const trailers: FleetRow = data.fleet?.trailers ?? { observed: data.trailers };
  const showOtherFleets = hasOtherFleetFigures([powerUnits, trailers]);
  const pendingNote = decodePendingNote(data.decode);

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <FleetRowView
          icon={<IconTruck01 className="size-6" aria-hidden />}
          label="Power units"
          row={powerUnits}
          showOtherFleets={showOtherFleets}
        />
        <FleetRowView
          icon={<IconContainer className="size-6" aria-hidden />}
          label="Trailers"
          row={trailers}
          showOtherFleets={showOtherFleets}
          className="border-t border-line"
        />
      </div>

      <p className="flex items-start gap-1.5 text-xs leading-5 text-label-tertiary">
        <IconInfoCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>{scanCaption(data)}</span>
      </p>

      {pendingNote ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-secondary px-4 py-2.5 text-sm text-label-secondary">
          <span className="min-w-0 flex-1">{pendingNote}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={refreshing}
          >
            <IconRefreshCw className={cn("size-4", refreshing && "animate-spin")} aria-hidden />
            Refresh
          </Button>
        </div>
      ) : null}

      <div className="grid gap-3 md:grid-cols-3">
        <BreakdownCard title="By make" items={data.by_make} />
        <BreakdownCard title="By body class" items={data.by_body_class} />
        <BreakdownCard title="By trailer body type" items={data.by_trailer_body_type} />
      </div>
    </div>
  );
}

interface FleetRowViewProps {
  icon: ReactNode;
  label: string;
  row: FleetRow;
  showOtherFleets: boolean;
  className?: string;
}

function FleetRowView({ icon, label, row, showOtherFleets, className }: FleetRowViewProps) {
  const agedCaption =
    row.aged_units !== undefined && row.aged_units > 0
      ? `over ${formatCount(row.aged_units)} decoded`
      : "(years)";
  return (
    <div
      className={cn(
        "grid grid-cols-2 items-center gap-4 px-4 py-4 sm:grid-cols-[minmax(120px,1fr)_repeat(3,minmax(0,1fr))]",
        showOtherFleets && "sm:grid-cols-[minmax(120px,1fr)_repeat(5,minmax(0,1fr))]",
        className,
      )}
    >
      <div className="col-span-2 flex items-center gap-3 sm:col-span-1">
        <span className="flex size-10 items-center justify-center rounded-lg bg-surface-secondary text-label-secondary">
          {icon}
        </span>
        <span className="text-sm font-semibold text-label">{label}</span>
      </div>
      <FleetFigure
        value={formatAgeYears(row.average_age_years)}
        label="Average age"
        caption={agedCaption}
      />
      <FleetFigure value={formatCount(row.reported)} label="Reported" caption="MCS-150" />
      <FleetFigure value={formatCount(row.observed)} label="Observed" caption="on inspections" />
      {showOtherFleets ? (
        <>
          <FleetFigure
            value={formatCount(row.seen_in_other_fleets)}
            label="Observed in"
            caption="other fleets"
          />
          <FleetFigure
            value={formatPercent(row.seen_in_other_fleets_pct, 0)}
            label="Observed in"
            caption="other fleets"
            tone="alert"
          />
        </>
      ) : null}
    </div>
  );
}

function FleetFigure({
  value,
  label,
  caption,
  tone,
}: {
  value: string;
  label: string;
  caption: string;
  tone?: "alert";
}) {
  return (
    <div className="flex flex-col items-center text-center">
      <span
        className={cn(
          "text-2xl font-medium tabular-nums text-label",
          tone === "alert" && "text-accent-red",
        )}
      >
        {value}
      </span>
      <span className="text-xs text-label-secondary">{label}</span>
      <span className="text-xs text-label-tertiary">{caption}</span>
    </div>
  );
}

function BreakdownCard({ title, items }: { title: string; items: LabelCount[] | undefined }) {
  const rows = rankBreakdown(items);
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4">
      <h3 className="text-xs font-medium tracking-wide text-label-tertiary uppercase">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-label-tertiary">No decoded vehicles yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.label} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="min-w-0 truncate text-label" title={row.label}>
                  {row.label}
                </span>
                <span className="shrink-0 tabular-nums text-label-secondary">
                  {formatCount(row.count)}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-secondary">
                <div
                  className="h-full rounded-full bg-chart-1"
                  style={{ width: `${Math.max(row.share * 100, 2)}%` }}
                />
              </div>
              {row.rest > 0 ? (
                <span className="text-xs text-label-tertiary">
                  + {formatCount(row.rest)} more in other groups
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
