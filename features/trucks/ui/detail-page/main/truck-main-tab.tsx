"use client";

import type { TruckOverviewRead, TruckRead } from "@/shared/api/generated/models";
import { useCanSeeRoadAlerts } from "@/entities/road-alert";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { isPoolAsset } from "@/shared/lib";
import { ReportingBoundary } from "@/shared/ui";

import {
  useTruckCurrentAssignmentQuery,
  useTruckTelematicsQuery,
} from "../../../hooks/use-truck-tracking-queries";
import { TruckLocationTracking } from "./truck-location-tracking";
import { TruckOwnershipCards, TruckSpecificationsCard } from "./truck-ownership-cards";
import { TruckRoadAlertsCard } from "./truck-road-alerts-card";
import { TruckStatCards } from "./truck-stat-cards";
import { TruckComplianceCard } from "../overview/truck-compliance-card";
import { TruckInsuranceCard } from "../overview/truck-insurance-card";
import { TruckMaintenanceCard } from "../overview/truck-maintenance-card";

/**
 * Main tab of the truck detail page (Figma 5864:91548): the stats strip →
 * Location & tracking (two thirds) beside Compliance (one third, scrolling
 * inside) → Road alerts (`tracking_position:read`: the driver app's latest
 * hazard warnings for this truck, live) → Ownership | Assignment | Insurance (`fleet_insurance:read`; it
 * reads its own endpoint) → Maintenance (two thirds) beside Specifications.
 * Without Insurance, Specifications moves up into its place. The overview
 * cards (Compliance, Maintenance) wait for `GET /trucks/{uuid}/overview` and
 * are left out if it fails; the rest reads its own endpoints. The overview's
 * assigned drivers feed Assignment's driver tooltips.
 */
export function TruckMainTab({
  truck,
  overview,
  documentsHref,
  maintenanceHref,
  onOpenIftaDecals,
}: {
  truck: TruckRead;
  overview: TruckOverviewRead | undefined;
  /** The truck's Documents tab, for the compliance card; null when it is hidden. */
  documentsHref: string | null;
  /** The truck's Maintenance tab, for the maintenance card's "See all"; null when it is hidden. */
  maintenanceHref: string | null;
  /** Opens the IFTA decals dialog from the compliance row; absent hides its "Open". */
  onOpenIftaDecals?: () => void;
}) {
  const { data: telematics } = useTruckTelematicsQuery(truck.uuid);
  const { data: assignment } = useTruckCurrentAssignmentQuery(truck.uuid);
  // The Insurance card hides itself without the permission; the grid is left out when it'd be empty.
  const canReadInsurance = useCan(PERMISSIONS.FLEET_INSURANCE_READ);
  const canSeeRoadAlerts = useCanSeeRoadAlerts();

  return (
    <div className="flex min-h-full flex-col gap-1">
      <TruckStatCards truckUuid={truck.uuid} telematics={telematics} />
      {/* Figma 5864:91548: Location & tracking (two thirds) beside Compliance
          (one third). The location card sets the row's height; Compliance is
          pinned to it (absolute) and scrolls its rows inside. Stacked below
          the container breakpoint, Compliance gets its own capped height. */}
      <div className="@container">
        <div className="flex flex-col gap-1 @5xl:flex-row">
          <TruckLocationTracking
            truck={truck}
            telematics={telematics}
            className="min-w-0 @5xl:flex-[2]"
          />
          {overview ? (
            <div className="relative min-w-0 @5xl:flex-1">
              <div className="flex h-[420px] flex-col @5xl:absolute @5xl:inset-0 @5xl:h-auto">
                <ReportingBoundary name="truck-overview" variant="compact">
                  <TruckComplianceCard
                    truckUuid={truck.uuid}
                    compliance={overview.compliance}
                    documentsHref={documentsHref}
                    onOpenIftaDecals={onOpenIftaDecals}
                    className="flex-1"
                  />
                </ReportingBoundary>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      {/* Road alerts belong with tracking, so they sit right under it; the card
          reads its own endpoint and is left out without the permission. */}
      {canSeeRoadAlerts ? (
        <ReportingBoundary name="truck-road-alerts" variant="compact">
          <TruckRoadAlertsCard truckUuid={truck.uuid} />
        </ReportingBoundary>
      ) : null}
      {/* Middle row: Ownership | Assignment | Insurance — Specifications takes
          Insurance's place when it's hidden (no `fleet_insurance:read`). */}
      <TruckOwnershipCards
        truck={truck}
        assignment={assignment}
        assignedDrivers={overview?.drivers.assigned}
        third={
          canReadInsurance ? (
            <ReportingBoundary name="truck-insurance" variant="compact">
              <TruckInsuranceCard truckUuid={truck.uuid} isPool={isPoolAsset(truck)} />
            </ReportingBoundary>
          ) : (
            <TruckSpecificationsCard truck={truck} />
          )
        }
      />
      {/* Bottom row: Maintenance (two thirds) | Specifications (one third). */}
      <div className="@container">
        <div className="flex flex-col gap-1 @5xl:flex-row">
          {overview ? (
            <ReportingBoundary name="truck-overview-cards" variant="compact">
              <TruckMaintenanceCard
                maintenance={overview.maintenance}
                maintenanceHref={maintenanceHref}
                className="min-w-0 @5xl:flex-[2]"
              />
            </ReportingBoundary>
          ) : null}
          {canReadInsurance ? (
            <TruckSpecificationsCard truck={truck} className="min-w-0 @5xl:flex-1" />
          ) : null}
        </div>
      </div>
    </div>
  );
}
