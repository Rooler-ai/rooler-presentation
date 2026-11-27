"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import type {
  AssignedDriver,
  TruckRead,
  VehicleAssignmentRead,
} from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import {
  CompanyBadge,
  EntityLink,
  InfoGridCard,
  VehicleOwnershipCard,
  type InfoGridItem,
} from "@/shared/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconInfoCircle, IconTool01, IconUserCheck01 } from "@/shared/ui/icons";

import { fmtInt } from "@/shared/lib/telemetry-format";
import { triStateLabel } from "@/shared/lib/tri-state";
import { formatFeetInches } from "@/shared/lib/units";
import { vehicleTypeLabel } from "@/shared/lib/vehicle-type";
import { assignedDriverLine } from "../../../lib/truck-overview";
import { CAB_TYPE_LABELS, specLabel } from "../../../lib/truck-specifications";
import { TRUCK_STATUS_CONFIG } from "../../../model";

const mile = (value: number | string | null | undefined) => {
  const numeric = value == null ? null : Number(value);
  return numeric == null || Number.isNaN(numeric) ? null : `${fmtInt(numeric)} mi`;
};

const assignmentItems = (
  truck: TruckRead,
  assignment: VehicleAssignmentRead | null | undefined,
  driverPageHref: (driverUuid: string) => string,
  assignedDrivers: AssignedDriver[] | undefined,
): InfoGridItem[] => {
  const status = TRUCK_STATUS_CONFIG.find((entry) => entry.apiValue === truck.status);
  const drivers = truck.assigned_drivers ?? [];
  const operator = drivers.find((driver) => driver.is_primary) ?? drivers[0];
  const coDriver = drivers.find((driver) => !driver.is_primary && driver !== operator);

  const driverLink = (driver: typeof operator) => {
    if (!driver) return null;
    const name = <EntityLink href={driverPageHref(driver.uuid)}>{driver.name}</EntityLink>;
    // The overview's "Assigned since … · score 86" (the score is null without `inspection:read`).
    const overviewDriver = assignedDrivers?.find((entry) => entry.uuid === driver.uuid);
    const line = overviewDriver ? assignedDriverLine(overviewDriver) : null;
    if (!line) return name;
    return (
      <span className="inline-flex items-center gap-1">
        {name}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="inline-flex shrink-0 text-label-tertiary hover:text-label-secondary"
              aria-label={`${driver.name ?? "Driver"}: ${line}`}
            >
              <IconInfoCircle className="size-4" aria-hidden="true" />
            </button>
          </TooltipTrigger>
          <TooltipContent>{line}</TooltipContent>
        </Tooltip>
      </span>
    );
  };

  return [
    // The company the truck runs under — shown whatever the selection, since a
    // pool truck ("Unassigned") is a state this page has to show. Who holds the
    // title is the Ownership card's business, not this row's.
    { label: "Company", value: <CompanyBadge company={truck.company} />, span: "full" },
    { label: "Assignment status", value: status?.label ?? truck.status },
    { label: "Primary driver", value: driverLink(operator) },
    { label: "Fleet manager", value: truck.fleet_manager?.name },
    { label: "Co driver", value: driverLink(coDriver) },
    { label: "Home site", value: truck.home_site?.name },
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

/** Formats a HERE truck-legal routing figure with its unit, or `null` when unset. */
const withUnit = (value: number | null | undefined, unit: string) =>
  value == null ? null : `${fmtInt(value)} ${unit}`;

const specificationItems = (truck: TruckRead): InfoGridItem[] => [
  { label: "Vehicle type", value: vehicleTypeLabel(truck.vehicle_type) },
  { label: "Cab", value: specLabel(CAB_TYPE_LABELS, truck.cab_type) },
  // Overall: the roof fairing is counted in. Dimensions read in feet-inches,
  // as the load's "Routed as" line does; the edit form takes them in inches.
  { label: "Overall height", value: formatFeetInches(truck.height_in) },
  { label: "Roof fairing", value: triStateLabel(truck.has_roof_fairing) },
  { label: "Width", value: formatFeetInches(truck.width_in) },
  { label: "Length", value: formatFeetInches(truck.length_in) },
  { label: "Gross weight", value: withUnit(truck.gross_weight_lbs, "lbs") },
  { label: "Empty weight", value: withUnit(truck.empty_weight_lbs, "lbs") },
  { label: "Weight per axle", value: withUnit(truck.weight_per_axle_lbs, "lbs") },
  // The declared weight (IRP / Form 2290), not the GVWR above.
  { label: "Registered weight", value: withUnit(truck.registered_weight_lbs, "lbs") },
  { label: "Axle count", value: truck.axle_count ?? null },
  { label: "Tire count", value: truck.tire_count ?? null },
  { label: "Fuel tank capacity", value: withUnit(truck.fuel_tank_capacity, "gal") },
  {
    label: "In service since",
    value: truck.in_service_on ? formatDate(truck.in_service_on) : null,
  },
];

/**
 * The truck's Specifications card (Figma 5864:91548, beside Maintenance): the
 * HERE truck-legal routing fields straight off the truck record, the roof
 * fairing (the edit mode's Aerodynamics group) beside the height it counts
 * into — its edit-mode counterpart lives in `TruckEditMain`.
 */
export function TruckSpecificationsCard({
  truck,
  className,
}: {
  truck: TruckRead;
  className?: string;
}) {
  return (
    <InfoGridCard
      icon={IconTool01}
      title="Specifications"
      items={specificationItems(truck)}
      className={cn("p-3", className)}
    />
  );
}

/**
 * Ownership + Assignment, then the row's third card (`third`: Insurance, or
 * Specifications when Insurance is hidden) — Figma 5864:91548's middle row.
 * Assignment reads the truck's active `/vehicle-history` entry; Ownership
 * reads `truck.ownership` (BAC-307). Each driver in Assignment carries an info
 * tooltip with the overview's "Assigned since … · score …" once
 * `GET /trucks/{uuid}/overview` has loaded.
 */
export function TruckOwnershipCards({
  truck,
  assignment,
  assignedDrivers,
  third,
}: {
  truck: TruckRead;
  assignment: VehicleAssignmentRead | null | undefined;
  /** The overview's assigned drivers (since / safety score); absent while it loads or failed. */
  assignedDrivers?: AssignedDriver[];
  /** The row's third card. */
  third?: ReactNode;
}) {
  // `?from=` included, so the driver page's back arrow returns here.
  const { driverPageHref } = useEntityDetailUrlOpeners();

  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-1 @3xl:grid-cols-2 @6xl:grid-cols-3">
        {/* Figma 1729:124211 pads these cards 12px all around, not the
            shared card's px-4. */}
        <VehicleOwnershipCard ownership={truck.ownership} className="p-3" />
        <InfoGridCard
          icon={IconUserCheck01}
          title="Assignment"
          items={assignmentItems(truck, assignment, driverPageHref, assignedDrivers)}
          className="p-3"
        />
        {third}
      </div>
    </div>
  );
}
