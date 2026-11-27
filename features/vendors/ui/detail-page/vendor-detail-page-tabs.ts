import type { ElementType } from "react";

import { IconFile06, IconHome05, IconUsers03 } from "@/shared/ui/icons";

/** Query param that deep-links the active tab. Absent / unknown → Main. */
export const VENDOR_DETAIL_TAB_PARAM = "tab";

/**
 * Section tabs of the vendor detail page (Figma 4065:89472) — Main (Address /
 * Billing Address / Billing over the vendor's bills, beside the details +
 * Files / Activity / Notes rail), Work orders (the work orders this vendor
 * serviced) and HR (owner contracts + the linked app user's referrals and
 * feedback). The old Accounting tab folded into Main's Bills section.
 */
export const VENDOR_DETAIL_TABS = [
  { value: "main", label: "Main", icon: IconHome05 },
  { value: "work_orders", label: "Work orders", icon: IconFile06 },
  { value: "hr", label: "HR", icon: IconUsers03 },
] as const satisfies readonly { value: string; label: string; icon: ElementType }[];

export type VendorDetailTabValue = (typeof VENDOR_DETAIL_TABS)[number]["value"];

export const isVendorDetailTabValue = (value: string | null): value is VendorDetailTabValue =>
  VENDOR_DETAIL_TABS.some((tab) => tab.value === value);
