import type { ElementType } from "react";

import { PERMISSIONS, type Permission } from "@/shared/rbac";
import type { SectionRouteTabCountTone } from "@/shared/ui/section-route-tabs";

import {
  IconBank,
  IconClipboardCheck,
  IconContainer,
  IconEdit02,
  IconFile06,
  IconFuel,
  IconNavigationPointer01,
  IconPieChart01,
  IconShield02,
  IconSignal02,
  IconSpeedometer03,
  IconTruck01,
  IconUsers01,
} from "@/shared/ui/icons";

/** Query param that deep-links the active tab. Absent / unknown → Main. */
export { DRIVER_DETAIL_TAB_PARAM } from "@/shared/lib";

/**
 * Section tabs of the driver detail page (Figma 1389:104443). Only "Main" has
 * content today — the rest render a coming-soon placeholder, but they ship now
 * so the page's information architecture matches the design.
 */
export const DRIVER_DETAIL_TABS = [
  { value: "main", label: "Main", icon: IconPieChart01 },
  {
    value: "accounting",
    label: "Accounting",
    icon: IconBank,
    requiredPermissions: [PERMISSIONS.AP_PAYROLL_READ],
  },
  {
    value: "fleet",
    label: "Fleet",
    icon: IconTruck01,
    requiredPermissions: [PERMISSIONS.TRUCK_READ, PERMISSIONS.TRAILER_READ],
  },
  {
    value: "trips",
    label: "Trips",
    icon: IconNavigationPointer01,
    requiredPermissions: [PERMISSIONS.TRIP_READ],
  },
  {
    value: "fuel",
    label: "Fuel",
    icon: IconFuel,
    requiredPermissions: [PERMISSIONS.FUEL_TRANSACTION_READ, PERMISSIONS.FUEL_CARD_READ],
  },
  {
    value: "toll",
    label: "Toll",
    icon: IconSignal02,
    requiredPermissions: [PERMISSIONS.TOLL_READ, PERMISSIONS.TOLL_DEVICE_READ],
  },
  {
    value: "documents",
    label: "Documents",
    icon: IconFile06,
    requiredPermissions: [PERMISSIONS.FILE_READ],
  },
  {
    value: "signatures",
    label: "Signatures",
    icon: IconEdit02,
    requiredPermissions: [PERMISSIONS.SIGNATURE_READ],
  },
  {
    value: "safety",
    label: "Safety",
    icon: IconShield02,
    requiredPermissions: [
      PERMISSIONS.CLAIM_READ,
      PERMISSIONS.COMPLIANCE_READ,
      PERMISSIONS.INSPECTION_READ,
    ],
  },
  {
    value: "inspections",
    label: "Inspections",
    icon: IconClipboardCheck,
    requiredPermissions: [PERMISSIONS.INSPECTION_READ],
  },
  {
    value: "events",
    label: "Events",
    icon: IconSpeedometer03,
    requiredPermissions: [PERMISSIONS.SAFETY_EVENT_READ],
  },
  {
    value: "hr",
    label: "HR",
    icon: IconUsers01,
    requiredPermissions: [
      PERMISSIONS.DRIVER_CONTRACTS_READ,
      PERMISSIONS.ONBOARDING_READ,
      PERMISSIONS.OFFBOARDING_READ,
      PERMISSIONS.LEAVE_REQUEST_READ,
    ],
  },
  {
    value: "inventory",
    label: "Inventory",
    icon: IconContainer,
    requiredPermissions: [PERMISSIONS.INVENTORY_ASSET_READ],
  },
] as const satisfies readonly {
  value: string;
  label: string;
  icon: ElementType;
  /** Any-of read access the tab's data needs; absent = every member who can open the page. */
  requiredPermissions?: readonly Permission[];
}[];

export type DriverDetailTabValue = (typeof DRIVER_DETAIL_TABS)[number]["value"];

/**
 * Per-tab count chips on the strip (the Inspections tab's open "Needs a person"
 * cards, the Events tab's open events). Composed outside the drivers slice and
 * passed in by the route, like the tab bodies; a missing or `undefined` entry
 * draws no chip.
 */
export type DriverDetailTabCounts = Partial<Record<DriverDetailTabValue, number | undefined>>;

/** Chip tone per tab; a tab not listed keeps the strip's neutral chip. */
export const DRIVER_DETAIL_TAB_COUNT_TONES: Partial<
  Record<DriverDetailTabValue, SectionRouteTabCountTone>
> = {
  events: "amber",
};

export const isDriverDetailTabValue = (value: string | null): value is DriverDetailTabValue =>
  DRIVER_DETAIL_TABS.some((tab) => tab.value === value);
