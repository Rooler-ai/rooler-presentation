"use client";

import type { AnalyticsPeriod } from "../../model/types";
import { ReportGroup } from "../report-group";
import { FuelByStateCard } from "./fuel-by-state-card";
import { FuelSpendChart } from "./fuel-spend-chart.lazy";
import { FuelTollKpis } from "./fuel-toll-kpis";
import { TollSpendChart } from "./toll-spend-chart.lazy";

/**
 * Company fuel & toll tab: daily spend, fuel by state (BAC-331 §5).
 * Company-level only — the per-truck cut lives on the truck detail page.
 */
export function AnalyticsFuelTollTab({ period }: { period: AnalyticsPeriod }) {
  return (
    <div className="flex flex-col gap-8">
      <ReportGroup
        title="Spend"
        caption="Fuel and toll totals for the period, and how they ran day by day."
      >
        <div className="flex flex-col gap-4">
          <FuelTollKpis period={period} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <FuelSpendChart period={period} />
            <TollSpendChart period={period} />
          </div>
        </div>
      </ReportGroup>
      <ReportGroup
        title="By state"
        caption="Where the fleet fuels and at what price — the raw material for IFTA."
      >
        <FuelByStateCard period={period} />
      </ReportGroup>
    </div>
  );
}
