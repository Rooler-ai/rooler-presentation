"use client";

import { DriverLicenseKindCard } from "@/entities/safety";
import type { DriverRead } from "@/shared/api/generated/models";
import { ReportingBoundary } from "@/shared/ui";

import { DriverComplianceContactCards } from "./driver-compliance-contact-cards";
import { DriverEarningsChart } from "./driver-earnings-chart";
import { DriverInfoCards, DriverInfoCardsSkeleton } from "./driver-info-cards";
import { DriverStatCards } from "./driver-stat-cards";

/**
 * Main tab of the driver detail page (Figma 1389:104144): totals strip, the
 * weekly earnings chart, the equipment / contract / fuel-card grid and the
 * compliance / emergency-contact grid, then the license kind and learner's
 * permit (`compliance:read`; the card renders nothing without it). White blocks separated by the page's
 * secondary background showing through. The totals, the chart and the
 * compliance cards need only the uuid, so they load beside the driver
 * itself; until it arrives (`driver` null) the equipment grid is a skeleton.
 */
export function DriverMainTab({
  driverUuid,
  driver,
}: {
  driverUuid: string;
  driver: DriverRead | null;
}) {
  return (
    <div className="flex flex-col gap-1">
      <DriverStatCards driverUuid={driverUuid} />
      <DriverEarningsChart driverUuid={driverUuid} />
      {driver ? <DriverInfoCards driver={driver} /> : <DriverInfoCardsSkeleton />}
      <DriverComplianceContactCards
        driverUuid={driverUuid}
        companyUuid={driver ? (driver.company?.uuid ?? null) : undefined}
      />
      <ReportingBoundary name="driver-license-kind" variant="compact">
        <DriverLicenseKindCard driverUuid={driverUuid} />
      </ReportingBoundary>
    </div>
  );
}
