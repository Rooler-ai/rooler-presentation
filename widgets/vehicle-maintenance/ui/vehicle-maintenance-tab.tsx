"use client";

import { useCallback } from "react";

import { WorkOrdersTable } from "@/features/work-orders";
import { DataPendingNotice, useScopedRouter } from "@/shared/ui";
import { DetailPageSection } from "@/shared/ui/detail";

import type { ServiceHistoryEntry } from "../model/vehicle-maintenance-mocks";
import { DailyMilesChart } from "./daily-miles-chart.lazy";
import { ServiceHistoryRail } from "./service-history-rail";
import { VehicleMaintenanceTable } from "./vehicle-maintenance-table";

export type VehicleMaintenanceTabProps = {
  /** Which side of the work-order / maintenance records this vehicle sits on. */
  vehicle: "truck" | "trailer";
  vehicleUuid: string;
  /**
   * Cards for the "Service & repair history" rail, supplied by the per-vehicle
   * binding — the trailer's come from `/fleet/maintenance-analytics`, the
   * truck's are still the mock.
   */
  serviceHistory: { entries: ServiceHistoryEntry[]; isLoading?: boolean; isError?: boolean };
};

/**
 * Maintenance tab of a vehicle detail page (Figma 1795:127650 for trucks,
 * 2044:165889 for trailers — the same frame): daily miles with service events,
 * the vehicle's work orders and maintenance schedule, beside a 412px
 * "Service & repair history" rail. Two independent scroll regions from `lg` up,
 * the driver Fleet tab's pattern.
 */
export function VehicleMaintenanceTab({
  vehicle,
  vehicleUuid,
  serviceHistory,
}: VehicleMaintenanceTabProps) {
  const router = useScopedRouter();

  const openWorkOrder = useCallback(
    (uuid: string) => {
      router.push(`/fleet/work-orders/${uuid}`);
    },
    [router],
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary lg:flex-row lg:overflow-hidden">
      <div className="flex min-w-0 flex-col gap-1 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {/* The chart section runs the tighter p-3 frame of the design's chart
            cards (Figma 1859:149300), unlike the table sections' px-4. */}
        <section className="flex flex-col gap-3 bg-surface p-3">
          <h2 className="text-lg/6 font-semibold text-label">Daily miles</h2>
          {/* A truck's curve is its real per-day mileage (BAC-306). A trailer
              has no such endpoint, so it says so instead of drawing a curve;
              its service markers would have nothing to sit on either. */}
          {vehicle === "truck" ? (
            <div className="rounded-2xl border border-line p-3">
              <DailyMilesChart truckUuid={vehicleUuid} />
            </div>
          ) : (
            <DataPendingNotice
              title="Daily miles"
              detail="Per-day mileage for a trailer is awaiting its analytics endpoint."
            />
          )}
        </section>

        {/* No `maxRows` cap — the tables grow with their rows and the column
            scrolls; further pages load via the table's viewport sentinel. */}
        <DetailPageSection title="Work Orders">
          <WorkOrdersTable
            truckUuid={vehicle === "truck" ? vehicleUuid : undefined}
            trailerUuid={vehicle === "trailer" ? vehicleUuid : undefined}
            hideToolbar
            autoHeight
            onOpenWorkOrder={openWorkOrder}
          />
        </DetailPageSection>

        <DetailPageSection title="Maintenance">
          <VehicleMaintenanceTable vehicle={vehicle} vehicleUuid={vehicleUuid} />
        </DetailPageSection>
      </div>

      <aside className="w-full shrink-0 lg:min-h-0 lg:w-[412px] lg:overflow-y-auto">
        <ServiceHistoryRail
          entries={serviceHistory.entries}
          isLoading={serviceHistory.isLoading}
          isError={serviceHistory.isError}
        />
      </aside>
    </div>
  );
}
