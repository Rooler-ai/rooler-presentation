import type { ComponentType } from "react";

import { IconCreditCard02, IconFile06, IconPieChart01, IconSignal01 } from "@/shared/ui/icons";

/**
 * The work order page's tabs (Figma 6559:127959 and 6690:152775, the header
 * standard's pills): Main first and the default (`useRecordTab`, `?tab=`),
 * then Payments, Activity and Documents.
 */
export const WORK_ORDER_DETAIL_TABS = [
  { value: "main", label: "Main", icon: IconPieChart01 },
  { value: "payments", label: "Payments", icon: IconCreditCard02 },
  { value: "activity", label: "Activity", icon: IconSignal01 },
  { value: "documents", label: "Documents", icon: IconFile06 },
] as const satisfies readonly { value: string; label: string; icon: ComponentType }[];

export type WorkOrderDetailTab = (typeof WORK_ORDER_DETAIL_TABS)[number]["value"];

export const WORK_ORDER_DETAIL_TAB_VALUES = WORK_ORDER_DETAIL_TABS.map(
  (tab) => tab.value,
) as readonly WorkOrderDetailTab[];
