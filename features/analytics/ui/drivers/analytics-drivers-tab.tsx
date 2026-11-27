"use client";

import type { AnalyticsPeriod } from "../../model/types";
import { ReportGroup } from "../report-group";
import { DriverPnlCard } from "./driver-pnl-card";
import { DriverRolePerformanceCard } from "./driver-role-performance-card.lazy";

/**
 * Driver economics tab (BAC-331 §3): the full-width per-driver P&L ranking,
 * then the contract-type comparison. Both cards span the row — the P&L table
 * is column-heavy and the comparison's horizontal bars want the width.
 */
export function AnalyticsDriversTab({ period }: { period: AnalyticsPeriod }) {
  return (
    <div className="flex flex-col gap-8">
      <ReportGroup
        title="Driver economics"
        caption="Each driver's revenue, pay and margin for the period, and how the contract types compare."
      >
        <div className="flex flex-col gap-4">
          <DriverPnlCard period={period} />
          <DriverRolePerformanceCard period={period} />
        </div>
      </ReportGroup>
    </div>
  );
}
