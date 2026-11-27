"use client";

import type { DriverRead } from "@/shared/api/generated/models";

import { DriverHrReviews } from "./driver-hr-reviews";
import { DriverHrStatCards } from "./driver-hr-stat-cards";
import {
  DriverEmploymentsTable,
  DriverHrContractHistory,
  DriverHrLeaveRequests,
  HrReferralsTable,
} from "./driver-hr-tables";

/**
 * HR tab of the driver detail page (Figma 1729:124288): summary strip over the
 * employments (company stints) / contract-history / referrals / leave-request
 * / reviews tables. The right column
 * (Contract card) is mounted by the page view in place of the usual sidebar.
 */
export function DriverHrTab({ driver }: { driver: DriverRead }) {
  return (
    <div className="flex flex-col gap-1">
      <DriverHrStatCards driver={driver} />
      <DriverEmploymentsTable driverUuid={driver.uuid} />
      <DriverHrContractHistory driver={driver} />
      <HrReferralsTable
        userUuid={driver.user?.uuid}
        tableId={`driver-hr-referrals-${driver.uuid}`}
      />
      <DriverHrLeaveRequests driver={driver} />
      <DriverHrReviews driverUuid={driver.uuid} driverName={driver.full_name ?? null} />
    </div>
  );
}
