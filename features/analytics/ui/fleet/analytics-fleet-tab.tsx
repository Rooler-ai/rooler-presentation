"use client";

import type { AnalyticsPeriod } from "../../model/types";
import { ReportGroup } from "../report-group";
import { FleetUtilizationCard } from "./fleet-utilization-card";
import { MaintenanceCostCard } from "./maintenance-cost-card.lazy";

/**
 * Fleet tab: utilization by truck + maintenance cost by truck (BAC-331 §4).
 * The monthly safety spend lives on the Safety tab.
 */
export function AnalyticsFleetTab({ period }: { period: AnalyticsPeriod }) {
  return (
    <div className="flex flex-col gap-8">
      <ReportGroup
        title="Utilization and maintenance"
        caption="Telemetry hours per truck, and the repair spend per truck for the period."
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <FleetUtilizationCard period={period} />
          <MaintenanceCostCard period={period} />
        </div>
      </ReportGroup>
    </div>
  );
}
