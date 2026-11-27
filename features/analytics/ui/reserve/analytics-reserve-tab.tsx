"use client";

import {
  useReserveByDispatcherQuery,
  useReserveByDriverQuery,
} from "../../hooks/use-reserve-analytics";
import type { AnalyticsPeriod } from "../../model/types";
import { ReportGroup } from "../report-group";
import { ReserveBreakdownCard } from "./reserve-breakdown-card";
import { ReserveDailyChart } from "./reserve-daily-chart.lazy";

/**
 * Reserve (margin) tab — broker pay minus driver pay (BAC-331 §7). NOT the
 * factoring reserve: same word, different number, they must never share a card.
 */
export function AnalyticsReserveTab({ period }: { period: AnalyticsPeriod }) {
  const drivers = useReserveByDriverQuery(period);
  const dispatchers = useReserveByDispatcherQuery(period);

  return (
    <div className="flex flex-col gap-8">
      <ReportGroup
        title="Reserve by day"
        caption="Broker pay minus driver pay across the period — the margin the company keeps. Not the factoring reserve."
      >
        <ReserveDailyChart period={period} />
      </ReportGroup>
      <ReportGroup title="Who keeps it" caption="The same reserve, per driver and per dispatcher.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ReserveBreakdownCard
            title="Reserve by driver"
            subtitle="Margin kept per driver, ranked by reserve"
            entityLabel="Driver"
            drillDown="driver"
            rows={drivers.data}
            isPending={drivers.isPending}
            isError={drivers.isError}
            error={drivers.error}
            onRetry={() => void drivers.refetch()}
          />
          <ReserveBreakdownCard
            title="Reserve by dispatcher"
            subtitle="Margin kept per dispatcher, ranked by reserve"
            entityLabel="Dispatcher"
            drillDown="dispatcher"
            rows={dispatchers.data}
            isPending={dispatchers.isPending}
            isError={dispatchers.isError}
            error={dispatchers.error}
            onRetry={() => void dispatchers.refetch()}
          />
        </div>
      </ReportGroup>
    </div>
  );
}
