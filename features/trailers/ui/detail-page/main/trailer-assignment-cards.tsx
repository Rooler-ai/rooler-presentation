"use client";

import type { TrailerRead, VehicleAssignmentRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { isPoolAsset } from "@/shared/lib";
import { formatDate } from "@/shared/lib/format";
import { fmtInt } from "@/shared/lib/telemetry-format";
import {
  CompanyBadge,
  EntityLink,
  InfoGridCard,
  ReportingBoundary,
  VehicleOwnershipCard,
  type InfoGridItem,
} from "@/shared/ui";
import { IconUserCheck01 } from "@/shared/ui/icons";

import { TRAILER_STATUS_CONFIG } from "../../../model";
import { TrailerInsuranceCard } from "./trailer-insurance-card";
import { TrailerSpecificationsCard } from "./trailer-specifications-card";

const mile = (value: number | string | null | undefined) => {
  const numeric = value == null ? null : Number(value);
  return numeric == null || Number.isNaN(numeric) ? null : `${fmtInt(numeric)} mi`;
};

const assignmentItems = (
  trailer: TrailerRead,
  assignment: VehicleAssignmentRead | null | undefined,
  driverPageHref: (driverUuid: string) => string,
): InfoGridItem[] => {
  const status = TRAILER_STATUS_CONFIG.find((entry) => entry.apiValue === trailer.status);
  const drivers = trailer.assigned_drivers ?? [];
  const operator = drivers.find((driver) => driver.is_primary) ?? drivers[0];
  const coDriver = drivers.find((driver) => !driver.is_primary && driver !== operator);

  const driverLink = (driver: typeof operator) =>
    driver ? <EntityLink href={driverPageHref(driver.uuid)}>{driver.name}</EntityLink> : null;

  return [
    // The company the trailer runs under, as on the truck page — "Unassigned" in the pool.
    { label: "Company", value: <CompanyBadge company={trailer.company} />, span: "full" },
    { label: "Assignment status", value: status?.label ?? trailer.status },
    { label: "Primary driver", value: driverLink(operator) },
    { label: "Fleet manager", value: trailer.fleet_manager?.name },
    { label: "Co driver", value: driverLink(coDriver) },
    { label: "Home site", value: trailer.home_site?.name },
    { label: "Location", value: assignment?.location, span: "full" },
    {
      label: "Pickup date",
      value: assignment?.pickup_date ? formatDate(assignment.pickup_date) : null,
    },
    {
      label: "Drop off date",
      value: assignment?.drop_off_date ? formatDate(assignment.drop_off_date) : null,
    },
    { label: "Mileage on pickup", value: mile(assignment?.pickup_mile) },
    { label: "Mileage on drop off", value: mile(assignment?.drop_off_mile) },
  ];
};

/**
 * The Assignment card on its own — the edit mode reuses it, since a trailer's
 * assignment has nothing to edit (see `TrailerEditMain`).
 */
export function TrailerAssignmentCard({
  trailer,
  assignment,
  className,
}: {
  trailer: TrailerRead;
  assignment: VehicleAssignmentRead | null | undefined;
  className?: string;
}) {
  // `?from=` included, so the driver page's back arrow returns here.
  const { driverPageHref } = useEntityDetailUrlOpeners();

  return (
    // Figma pads these cards 12px all around, not the shared card's px-4.
    <InfoGridCard
      icon={IconUserCheck01}
      title="Assignment"
      items={assignmentItems(trailer, assignment, driverPageHref)}
      className={className ?? "p-3"}
    />
  );
}

/**
 * Ownership + Assignment cards under Location & tracking (Figma 2044:164505) —
 * the truck page's row, now that `TrailerRead` carries the same
 * `VehicleOwnership` title record trucks do. The third slot is the trailer's
 * Insurance card (its place on its company's policies); Specifications
 * (dimensions, weights, aero devices) wraps onto the next row.
 */
export function TrailerAssignmentCards({
  trailer,
  assignment,
}: {
  trailer: TrailerRead;
  assignment: VehicleAssignmentRead | null | undefined;
}) {
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-1 @3xl:grid-cols-2 @6xl:grid-cols-3">
        {/* Figma pads these cards 12px all around, not the shared card's px-4. */}
        <VehicleOwnershipCard ownership={trailer.ownership} className="p-3" />
        <TrailerAssignmentCard trailer={trailer} assignment={assignment} />
        <ReportingBoundary name="trailer-insurance" variant="compact">
          <TrailerInsuranceCard trailerUuid={trailer.uuid} isPool={isPoolAsset(trailer)} />
        </ReportingBoundary>
        <TrailerSpecificationsCard trailer={trailer} />
      </div>
    </div>
  );
}
