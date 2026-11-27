import { DriverStatus } from "@/shared/api/generated/models";

/** Human labels for the `DriverStatus` enum — used by the Hire dialog. */
export const DRIVER_STATUS_OPTIONS: { value: DriverStatus; label: string }[] = [
  { value: DriverStatus.ready, label: "Ready" },
  { value: DriverStatus.re_update, label: "Re-update" },
  { value: DriverStatus.covered, label: "Covered" },
  { value: DriverStatus.rest, label: "Rest" },
  { value: DriverStatus.home, label: "Home" },
  { value: DriverStatus.vacation, label: "Vacation" },
  { value: DriverStatus.shop, label: "Shop" },
  { value: DriverStatus.hold_for_load, label: "Hold for load" },
];
