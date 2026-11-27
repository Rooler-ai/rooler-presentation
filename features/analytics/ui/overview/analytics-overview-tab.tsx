"use client";

import type { AnalyticsPeriod } from "../../model/types";
import { ReportGroup } from "../report-group";
import { FleetTruckPnlTable } from "./fleet-truck-pnl-table";
import { OverviewByCompany } from "./overview-by-company";
import { OverviewHero } from "./overview-hero";
import { TrendEmptyLoadedChart } from "./trend-empty-loaded-chart.lazy";
import { TrendLoadStatusDonut } from "./trend-load-status-donut.lazy";
import { TrendProfitabilityChart } from "./trend-profitability-chart.lazy";
import { TruckPeriodComparisonCard } from "./truck-period-comparison-card";
import { UnassignedMoneyCard } from "./unassigned-money-card";
import { UnitEconomicsStrip } from "./unit-economics-strip";

/**
 * The "CEO board" tab over the selected companies (BAC-331 §1), the
 * design-refresh layout: hero P&L figures with vs-last trends, the
 * unit-economics band (+ their per-company split), profitability +
 * load-portfolio row, the per-truck table, miles + unassigned-money row, and
 * the collapsed pay-period comparison.
 */
export function AnalyticsOverviewTab({ period }: { period: AnalyticsPeriod }) {
  return (
    <div className="flex flex-col gap-8">
      <ReportGroup
        title="Profit and loss"
        caption="The operating P&L of the companies picked above for the period, with the per-mile and per-truck rates under it."
      >
        <div className="flex flex-col gap-4">
          <OverviewHero period={period} />
          <UnitEconomicsStrip period={period} />
          <OverviewByCompany period={period} />
        </div>
      </ReportGroup>
      <ReportGroup
        title="Profitability and loads"
        caption="Revenue, expenses and margin per settlement period, and where the period's loads stand."
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr]">
          <TrendProfitabilityChart period={period} />
          <TrendLoadStatusDonut period={period} />
        </div>
      </ReportGroup>
      <ReportGroup title="Trucks" caption="Each truck's own P&L for the period.">
        <FleetTruckPnlTable period={period} />
      </ReportGroup>
      <ReportGroup
        title="Miles and unassigned money"
        caption="Loaded against empty miles, and the charges and expenses no load has claimed yet."
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr]">
          <TrendEmptyLoadedChart period={period} />
          <UnassignedMoneyCard period={period} />
        </div>
      </ReportGroup>
      <ReportGroup
        title="Pay periods"
        caption="The same P&L cut per settlement period, side by side."
      >
        <TruckPeriodComparisonCard period={period} />
      </ReportGroup>
    </div>
  );
}
