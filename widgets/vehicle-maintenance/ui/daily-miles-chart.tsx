"use client";

import { useMemo } from "react";

import { toIsoDate } from "@/shared/lib/format";
import { DailyMilesChart as SharedDailyMilesChart, type DailyMilesChartPoint } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useTruckDailyMilesQuery } from "../hooks/use-truck-daily-miles";
import {
  useVehicleServiceEventsQuery,
  type VehicleServiceEvent,
} from "../hooks/use-vehicle-service-events";
import type { TruckDailyMilesRow } from "@/shared/api/generated/models";

/** Normalizes a day-of-month string ("05" and "5" alike) to the series key. */
const dayKey = (day: string) => String(Number(day));

/**
 * Real rows → chart points. The backend already sends a continuous series over
 * the requested window (zero-mile days are real zeroes); `null` miles = no
 * data, plotted as 0 so the line stays unbroken.
 */
function rowsToSeries(rows: TruckDailyMilesRow[]): DailyMilesChartPoint[] {
  return rows
    .filter((row) => row.date)
    .map((row) => ({
      day: String(Number(row.date!.slice(8, 10))),
      miles: row.miles ?? 0,
    }));
}

/**
 * Pin every real event onto its day of the current-month series; events
 * outside that month are dropped. A day draws ONE marker no matter how many
 * events land on it — the attached list (chronological) feeds the tooltip.
 */
function overlayEvents(
  series: DailyMilesChartPoint[],
  events: VehicleServiceEvent[] | undefined,
): DailyMilesChartPoint[] {
  if (!events?.length) return series;

  const monthPrefix = toIsoDate(new Date()).slice(0, 8);
  const byDay = new Map<string, NonNullable<DailyMilesChartPoint["events"]>>();
  for (const event of events) {
    if (!event.date.startsWith(monthPrefix)) continue;
    const day = dayKey(event.date.slice(8, 10));
    const dayEvents = byDay.get(day) ?? [];
    dayEvents.push({ kind: event.kind, title: event.title, cost: event.cost });
    byDay.set(day, dayEvents);
  }

  return series.map((point) => {
    const dayEvents = byDay.get(dayKey(point.day));
    return dayEvents ? { ...point, events: dayEvents } : point;
  });
}

/**
 * A truck's daily miles for the current month with service events pinned on the
 * line: the series is `POST /analytics/truck-daily-miles` (BAC-306), the markers
 * `/fleet/maintenance-analytics`. While the series loads the frame holds a
 * skeleton; when it fails it says so and offers a retry — it never draws a
 * stand-in curve, which read as real mileage. Trucks only: a trailer has no
 * daily-miles endpoint and its tab shows a notice instead of this chart. The
 * chart itself is the shared presentational `DailyMilesChart`.
 */
export default function DailyMilesChart({ truckUuid }: { truckUuid: string }) {
  const { data: events } = useVehicleServiceEventsQuery("truck", truckUuid);
  const dailyMiles = useTruckDailyMilesQuery(truckUuid, true);
  const points = useMemo(
    () => (dailyMiles.data ? overlayEvents(rowsToSeries(dailyMiles.data), events) : null),
    [dailyMiles.data, events],
  );

  if (points) return <SharedDailyMilesChart points={points} />;
  if (dailyMiles.isError) {
    return (
      <div
        role="alert"
        className="flex h-[217px] flex-col items-center justify-center gap-2 text-sm text-label-secondary"
      >
        Daily miles could not be loaded.
        <Button variant="outline" size="sm" onClick={() => void dailyMiles.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  return <Skeleton className="h-[217px] w-full" aria-label="Loading daily miles" />;
}
