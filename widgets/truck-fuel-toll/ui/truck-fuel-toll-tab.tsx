"use client";

import { parseISO } from "date-fns";

import { FuelTrendChart, FuelUsageCard, type FuelTrendSeries } from "@/entities/fuel";
import { FuelCardAssignmentTable } from "@/features/fuel-cards";
import { FuelTransactionsTable } from "@/features/fuel-transactions";
import { TollDeviceAssignmentTable } from "@/features/toll-devices";
import { TollsTable } from "@/features/tolls";
import { DetailPageSection } from "@/shared/ui/detail";

import {
  useTruckFuelCostEfficiencyQuery,
  useTruckFuelUsageQuery,
} from "../hooks/use-truck-fuel-analytics";
import { TruckFuelTollKpis } from "./truck-fuel-toll-kpis";
import { TruckFuelTollRail } from "./truck-fuel-toll-rail";

/** Toll rides on top (blue), cost under it (green), efficiency lowest (red). */
const TREND_SERIES: FuelTrendSeries[] = [
  { key: "toll", label: "Toll", color: "var(--chart-2)" },
  { key: "cost", label: "Cost", color: "var(--chart-1)" },
  { key: "efficiency", label: "Efficiency", color: "var(--chart-5)" },
];

/** Donut wired to this truck's used/wasted split (BAC-319). */
function TruckFuelUsage({ truckUuid }: { truckUuid: string }) {
  const { data, isLoading } = useTruckFuelUsageQuery(truckUuid);
  return (
    <FuelUsageCard
      usedPct={data?.used_pct ?? 0}
      wastedPct={data?.wasted_pct ?? 0}
      isLoading={isLoading}
    />
  );
}

/** Daily toll/cost/efficiency series — the design's 1–30 x-axis (BAC-319). */
function TruckFuelTrend({ truckUuid }: { truckUuid: string }) {
  const { data } = useTruckFuelCostEfficiencyQuery(truckUuid);
  const points = (data ?? [])
    .filter((row) => row.period)
    .map((row) => ({
      x: String(parseISO(row.period).getDate()),
      toll: row.toll_cost,
      cost: row.fuel_cost,
      // Telemetry: null means "no telematics data", not zero — keep the gap.
      efficiency: row.efficiency,
    }));
  return <FuelTrendChart series={TREND_SERIES} data={points} />;
}

export type TruckFuelTollTabProps = {
  truckUuid: string;
};

/**
 * Fuel & Toll tab of the truck detail page (Figma 1795:128742): a wide left
 * column — the fuel KPI strip, the usage/cost charts, this truck's purchases
 * and crossings, then what it has carried — beside a 412px rail holding the
 * fuel card and transponder assigned to it.
 *
 * Both tables reuse the fleet-wide lists scoped to this truck, both histories
 * the assignment timelines the card and transponder pages show, and the rail
 * the shared "Card info" grid. The KPI strip and both charts read the
 * `GET /analytics/truck-fuel-*` family (BAC-319) — the whole tab is live data.
 */
export function TruckFuelTollTab({ truckUuid }: TruckFuelTollTabProps) {
  return (
    // Two independent scroll regions from `lg` up, like the Maintenance tab's
    // body and rail: the rail keeps the card and transponder in view while the
    // transactions below are scrolled. Stacked below `lg` there is one column,
    // so the tab scrolls as a whole instead.
    <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-1 overflow-y-auto bg-surface-secondary lg:grid-cols-[minmax(0,1fr)_412px] lg:overflow-hidden">
      <div className="flex min-w-0 flex-col gap-1 lg:min-h-0 lg:overflow-y-auto">
        <TruckFuelTollKpis truckUuid={truckUuid} />

        {/* The donut takes a fixed third, the trend chart the rest — as in Figma. */}
        <div className="grid grid-cols-1 gap-1 xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
          <TruckFuelUsage truckUuid={truckUuid} />
          <DetailPageSection title="Fuel Cost & Efficiency & Toll">
            <TruckFuelTrend truckUuid={truckUuid} />
          </DetailPageSection>
        </div>

        {/* Both lists are read-only here — editing and voiding a purchase or a
            crossing belong to their own reconciliation queues under Fuel/Tolls. */}
        <DetailPageSection title="Fuel transactions" maxRows={6}>
          <FuelTransactionsTable
            truckUuid={truckUuid}
            hideToolbar
            hideActions
            autoHeight
            filtersParamKey="fuel_filters"
          />
        </DetailPageSection>

        <DetailPageSection title="Toll transactions" maxRows={6}>
          <TollsTable
            truckUuid={truckUuid}
            hideToolbar
            hideActions
            autoHeight
            filtersParamKey="toll_filters"
          />
        </DetailPageSection>

        {/* History is what the truck has *carried*, not what it spent: the two
            assignment lists, each read from the truck's end of the same list
            the card and transponder pages read from theirs. */}
        <DetailPageSection title="Card history" maxRows={6}>
          <FuelCardAssignmentTable scope={{ by: "truck", uuid: truckUuid }} />
        </DetailPageSection>

        <DetailPageSection title="Transponder history" maxRows={6}>
          <TollDeviceAssignmentTable scope={{ by: "truck", uuid: truckUuid }} />
        </DetailPageSection>
      </div>

      <div className="lg:min-h-0 lg:overflow-y-auto">
        <TruckFuelTollRail truckUuid={truckUuid} />
      </div>
    </div>
  );
}
