"use client";

import type { VehicleOwnershipRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { fmtInt } from "@/shared/lib/telemetry-format";
import { OWNERSHIP_TYPE_LABELS } from "@/shared/lib/vehicle-ownership";
import { IconBuilding07 } from "@/shared/ui/icons";

import { InfoGridCard, type InfoGridItem } from "./info-grid-card";

const mile = (value: number | string | null | undefined) => {
  const numeric = value == null ? null : Number(value);
  return numeric == null || Number.isNaN(numeric) ? null : `${fmtInt(numeric)} mi`;
};

/**
 * Rows of the `VehicleOwnership` title record, in the order the design draws
 * them. "Owner" is the backend's `owner_name` — the owning driver, the owning
 * vendor or `owner_company_name`, whichever holds the title; the MC row is the
 * number alone, so an owner company is never read as its MC number.
 */
export function vehicleOwnershipItems(
  ownership: VehicleOwnershipRead | null | undefined,
): InfoGridItem[] {
  return [
    {
      label: "Ownership type",
      value: ownership ? OWNERSHIP_TYPE_LABELS[ownership.ownership_type] : null,
      span: "full",
    },
    { label: "Company MC number", value: ownership?.owner_company_mc_number, span: "full" },
    { label: "Pickup odometer", value: mile(ownership?.acquisition_odometer) },
    { label: "Owner", value: ownership?.owner_name },
    {
      label: "Primary warranty",
      value: ownership?.primary_warranty_expires_on
        ? formatDate(ownership.primary_warranty_expires_on)
        : null,
    },
    {
      label: "Secondary warranty",
      value: ownership?.secondary_warranty_expires_on
        ? formatDate(ownership.secondary_warranty_expires_on)
        : null,
    },
    { label: "Notes", value: ownership?.notes, span: "full" },
  ];
}

/**
 * "Ownership" card of a vehicle's Main tab (Figma 1729:124211) — who holds
 * title, and the warranty dates that come with it.
 *
 * Trucks and trailers carry the same `VehicleOwnershipRead` on their read
 * models and draw the same card, so it lives here rather than once per feature.
 * A vehicle with no ownership record on file still renders the grid, dashed —
 * "nothing entered yet" is a state the page has to show.
 */
export function VehicleOwnershipCard({
  ownership,
  className,
}: {
  ownership: VehicleOwnershipRead | null | undefined;
  className?: string;
}) {
  return (
    <InfoGridCard
      icon={IconBuilding07}
      title="Ownership"
      items={vehicleOwnershipItems(ownership)}
      className={className}
    />
  );
}
