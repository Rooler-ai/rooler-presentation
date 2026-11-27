import type { ElementType } from "react";

import { PERMISSIONS, type Permission } from "@/shared/rbac";

import {
  IconClipboardCheck,
  IconClockRewind,
  IconFile06,
  IconFileSearch01,
  IconPieChart01,
  IconShield02,
  IconTool01,
  IconWallet03,
} from "@/shared/ui/icons";

/** Query param that deep-links the active tab. Absent / unknown → Main. */
export const TRAILER_DETAIL_TAB_PARAM = "tab";

/**
 * Section tabs of the trailer detail page (Figma 2044:164505) — the truck's
 * strip minus "Fuel & Toll": a trailer carries no fuel card and no toll device,
 * and the design drops the tab accordingly.
 *
 * Every tab but Main ships as a placeholder so the page's information
 * architecture matches the design — each section replaces its placeholder as it
 * gets built.
 */
export const TRAILER_DETAIL_TABS = [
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
    value: "claims",
    label: "Claims",
    icon: IconShield02,
    requiredPermissions: [PERMISSIONS.CLAIM_READ],
  },
  { value: "history", label: "History", icon: IconClockRewind },
] as const satisfies readonly {
  value: string;
  label: string;
  icon: ElementType;
  /** Any-of read access the tab's data needs; absent = every member who can open the page. */
  requiredPermissions?: readonly Permission[];
}[];

export type TrailerDetailTabValue = (typeof TRAILER_DETAIL_TABS)[number]["value"];

export const isTrailerDetailTabValue = (value: string | null): value is TrailerDetailTabValue =>
  TRAILER_DETAIL_TABS.some((tab) => tab.value === value);
