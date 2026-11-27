"use client";

import { FuelTransactionsTable } from "@/features/fuel-transactions";
import { DetailPageSection } from "@/shared/ui/detail";

import { DriverFuelCardInfo } from "./driver-fuel-card-info";
import { DriverFuelCostChart } from "./driver-fuel-cost-chart";
import { DriverFuelKpis } from "./driver-fuel-kpis";
import { DriverFuelUsageCard } from "./driver-fuel-usage-card";

export type DriverFuelTabProps = {
  driverUuid: string;
};

/**
 * Fuel tab of the driver detail page (Figma 1483:109112): a wide left column —
 * the fuel KPI strip, the usage/cost charts and the driver's card purchases —
 * beside a 412px rail holding their fuel assignment and its holder history.
 *
 * The purchases table reuses the fuel-transactions list and the rail reuses the
 * card page's `FuelCardSidePanel`, both scoped to this driver. Only the KPI strip
 * and the two charts are placeholder until the fuel-analytics API ships
 * (the driver-fuel analytics endpoints).
 */
export function DriverFuelTab({ driverUuid }: DriverFuelTabProps) {
  return (
    // Two independent scroll regions from `lg` up, like the Main tab's body and
    // sidebar: the rail keeps the fuel card in view while the purchases below
    // are scrolled. Stacked below `lg` there is one column, so the tab scrolls
    // as a whole instead.
    <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-1 overflow-y-auto bg-surface-secondary lg:grid-cols-[minmax(0,1fr)_412px] lg:overflow-hidden">
      <div className="flex min-w-0 flex-col gap-1 lg:min-h-0 lg:overflow-y-auto">
        <DriverFuelKpis driverUuid={driverUuid} />

        {/* The donut takes a fixed third, the trend chart the rest — as in Figma. */}
        <div className="grid grid-cols-1 gap-1 xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
          <DriverFuelUsageCard driverUuid={driverUuid} />
          <DetailPageSection title="Fuel Cost & Efficiency">
            <DriverFuelCostChart driverUuid={driverUuid} />
          </DetailPageSection>
        </div>

        <DetailPageSection title="Transactions" maxRows={6}>
          <FuelTransactionsTable
            driverUuid={driverUuid}
            hideToolbar
            autoHeight
            filtersParamKey="fuel_filters"
          />
        </DetailPageSection>
      </div>

      {/* The Card-info grid and its holder tabs are each their own surface card,
          stacked with the page-background gap between them. */}
      <div className="lg:min-h-0 lg:overflow-y-auto">
        <DriverFuelCardInfo driverUuid={driverUuid} />
      </div>
    </div>
  );
}
