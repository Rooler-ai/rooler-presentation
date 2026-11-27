import type { ElementType } from "react";

import { PERMISSIONS, type Permission } from "@/shared/rbac";

import {
  IconClipboardCheck,
  IconClockRewind,
  IconContainer,
  IconFile06,
  IconFolder,
  IconFileSearch01,
  IconPieChart01,
  IconReceiptCheck,
  IconShield02,
  IconSignal01,
  IconTool01,
  IconWallet03,
} from "@/shared/ui/icons";

/** Query param that deep-links the active tab. Absent / unknown → Main. */
export const TRUCK_DETAIL_TAB_PARAM = "tab";

/**
 * Section tabs of the truck detail page (Figma 1686:122527). Every tab ships
 * now as a placeholder so the page's information architecture matches the
 * design — each section replaces its placeholder as it gets built.
 */
export const TRUCK_DETAIL_TABS = [
  { value: "main", label: "Main", icon: IconPieChart01 },
  { value: "finances", label: "Finances", icon: IconWallet03 },
  {
    value: "maintenance",
    label: "Maintenance",
    icon: IconTool01,
    requiredPermissions: [PERMISSIONS.MAINTENANCE_READ, PERMISSIONS.WORK_ORDER_READ],
  },
  {
    value: "documents",
    label: "Documents",
    icon: IconFile06,
    requiredPermissions: [PERMISSIONS.FILE_READ],
  },
  // §38: what the truck must carry for a roadside inspection, the QR card and
  // its scans. Reads `truck:read` like the page itself.
  { value: "binder", label: "Binder", icon: IconFolder },
  {
    value: "pti",
    label: "PTI",
    icon: IconClipboardCheck,
    requiredPermissions: [PERMISSIONS.PTI_READ],
  },
  {
    value: "inspections",
    label: "Inspections",
    icon: IconFileSearch01,
    requiredPermissions: [PERMISSIONS.INSPECTION_READ],
  },
  {
    value: "fuel-toll",
    label: "Fuel & Toll",
    icon: IconReceiptCheck,
    requiredPermissions: [PERMISSIONS.FUEL_TRANSACTION_READ, PERMISSIONS.TOLL_READ],
  },
  {
    value: "inventory",
    label: "Inventory",
    icon: IconContainer,
    requiredPermissions: [PERMISSIONS.INVENTORY_ASSET_READ],
  },
  {
    value: "claims",
    label: "Claims",
    icon: IconShield02,
    requiredPermissions: [PERMISSIONS.CLAIM_READ],
  },
  // The event log + notes that used to sit in the Main sidebar's Activity |
  // Notes switcher, laid out like the candidate page's Activity tab. Not the
  // same as History, which lists driver assignment episodes.
  { value: "activity", label: "Activity", icon: IconSignal01 },
  { value: "history", label: "History", icon: IconClockRewind },
] as const satisfies readonly {
  value: string;
  label: string;
  icon: ElementType;
  /** Any-of read access the tab's data needs; absent = every member who can open the page. */
  requiredPermissions?: readonly Permission[];
}[];

export type TruckDetailTabValue = (typeof TRUCK_DETAIL_TABS)[number]["value"];

export const isTruckDetailTabValue = (value: string | null): value is TruckDetailTabValue =>
  TRUCK_DETAIL_TABS.some((tab) => tab.value === value);
