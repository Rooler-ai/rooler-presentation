"use client";

import { useMemo } from "react";

import { InspectionsTable, useVehicleInspectionSummaryQuery } from "@/features/inspection";
import { useScopedHref } from "@/shared/tenancy";
import { ReportingBoundary } from "@/shared/ui";
import { buildInspectionPrefillHref } from "@/widgets/create-inspection-page";

import { buildInspectionKpis } from "../model/inspection-kpis";
import { useVehicleInspectionDefaults } from "../model/use-vehicle-inspection-defaults";
import { TruckInspectionNeedsAction } from "./truck-inspection-needs-action";
import { VehicleInspectionKpis } from "./vehicle-inspection-kpis";

export type VehicleInspectionsTabProps = {
  /** Which vehicle seat of the inspection to scope by. */
  vehicle: "truck" | "trailer";
  vehicleUuid: string;
};

/**
 * Inspections tab of a vehicle detail page (Figma 1795:128461 for trucks,
 * 2044:166672 for trailers — the same frame): the KPI strip over the vehicle's
 * inspections, the table keeping its own toolbar — title, search and Create
 * inspection on one row, as in the design.
 *
 * The strip reads the backend's current-month aggregate
 * (`/analytics/vehicle-inspection-summary`), which takes the vehicle type, so
 * both bindings share it; the table drains the inspection list itself — two
 * requests, each shaped for its consumer.
 *
 * A truck adds the §36 band between the strip and the table — open close-outs
 * ("Needs action") and unrepaired out-of-service defects — from
 * `GET /trucks/{uuid}/inspection-summary`, a trucks-only endpoint, so trailers
 * go without it. The strip stays on the analytics aggregate for both: the
 * summary's cards are a different read (Levels 1, 2, 5, 6 over 24 months —
 * inspections / out of service / clean), not this month's cost and verdicts.
 *
 * The design draws the table with the loads columns (Broker / Dispatcher /
 * Rate / Mile / RPM) and dates in every cell — placeholder content carried over
 * from the frame it was copied from. Inspections keep their own columns.
 */
export function VehicleInspectionsTab({ vehicle, vehicleUuid }: VehicleInspectionsTabProps) {
  const { data: summary, isLoading } = useVehicleInspectionSummaryQuery(vehicle, vehicleUuid);

  const stats = useMemo(() => buildInspectionKpis(summary ?? null), [summary]);

  // Create inspection opens on this vehicle: the unit itself pinned, its crew
  // and the coupled unit prefilled but free to change. Those travel to the
  // create page as query params — it is a page now, not a dialog this tab owns.
  const scopedHref = useScopedHref();
  const { createDefaults, lockedFields, companyUuid } = useVehicleInspectionDefaults(
    vehicle,
    vehicleUuid,
  );
  const newInspectionHref = useMemo(
    () =>
      scopedHref(
        buildInspectionPrefillHref(
          "/safety/inspection/new",
          createDefaults,
          lockedFields,
          companyUuid,
        ),
      ),
    [scopedHref, createDefaults, lockedFields, companyUuid],
  );

  return (
    // 4px gaps of page background between the white sections — the band under
    // the page's tab strip (Figma 1795:128461).
    <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary">
      <VehicleInspectionKpis stats={stats} isLoading={isLoading} />

      {vehicle === "truck" ? (
        <ReportingBoundary name="truck-inspection-needs-action" variant="compact">
          <TruckInspectionNeedsAction truckUuid={vehicleUuid} />
        </ReportingBoundary>
      ) : null}

      {/* The card runs to the bottom of the page, but the table inside it is
          only as tall as its rows (Figma 1948:151916) — hence `autoHeight`.
          It never drops below half the screen: on a short screen the strip and
          the band above keep their height and the page scrolls to the table,
          which then scrolls its rows inside. No top padding: the table's own
          toolbar carries the design's 12px. */}
      <div className="flex min-h-[50vh] flex-1 flex-col bg-surface px-3 pb-3">
        <InspectionsTable
          truckUuid={vehicle === "truck" ? vehicleUuid : undefined}
          trailerUuid={vehicle === "trailer" ? vehicleUuid : undefined}
          title="Inspection"
          newInspectionHref={newInspectionHref}
          autoHeight
        />
      </div>
    </div>
  );
}
