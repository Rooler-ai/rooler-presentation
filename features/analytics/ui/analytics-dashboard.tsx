"use client";

import { DispatcherByPeriodCard } from "./dispatcher-by-period-card";
import { DispatcherPerformanceCard } from "./dispatcher-performance-card.lazy";
import { KpiRow } from "./kpi-row";
import { LoadsByStatusChart } from "./loads-by-status-chart.lazy";
import { RevenueTrendChart } from "./revenue-trend-chart.lazy";
import { ShipmentPipelineCard } from "./shipment-pipeline-card.lazy";
import { TopCustomersCard } from "./top-customers-card";
import { TopDriversCard } from "./top-drivers-card";
import { USMap } from "./us-map.lazy";
import { UtilizationGapCard } from "./utilization-gap-card";
import type { AnalyticsPeriod } from "../model/types";
import { ReportGroup } from "./report-group";

/**
 * Dispatch analytics dashboard for the selected period. Each widget owns its
 * own query (independent loading, no waterfall); the `period` is the only
 * input.
 */
export function AnalyticsDashboard({ period }: { period: AnalyticsPeriod }) {
  return (
    <div className="flex flex-col gap-8">
      <ReportGroup
        title="Volume and revenue"
        caption="What the period moved and earned: the totals, revenue by day and the loads by status."
      >
        <div className="flex flex-col gap-4">
          <KpiRow period={period} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <RevenueTrendChart period={period} />
            </div>
            <LoadsByStatusChart period={period} />
          </div>
        </div>
      </ReportGroup>
      <ReportGroup
        title="Drivers and dispatchers"
        caption="Who moved it: the top drivers, each dispatcher's results, the uncovered driver-days and the dispatchers by pay period."
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <TopDriversCard period={period} />
          <div className="lg:col-span-2">
            <DispatcherPerformanceCard period={period} />
          </div>
          <UtilizationGapCard period={period} />
          <div className="lg:col-span-2">
            <DispatcherByPeriodCard period={period} />
          </div>
        </div>
      </ReportGroup>
      <ReportGroup
        title="Lanes and customers"
        caption="Where the freight picked up and delivered, and who paid for it."
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <USMap period={period} />
          </div>
          <TopCustomersCard period={period} />
        </div>
      </ReportGroup>
      {/* Forward-looking by design — anchored to today, not to `period`. */}
      <ReportGroup
        title="Ahead"
        caption="Loads already booked beyond today — anchored to today, not to the selected period."
      >
        <ShipmentPipelineCard />
      </ReportGroup>
    </div>
  );
}
