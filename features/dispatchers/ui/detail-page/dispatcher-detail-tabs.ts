import type { ComponentType } from "react";

import { IconFile06, IconPieChart01, IconSignal01 } from "@/shared/ui/icons";

/**
 * The dispatcher page's tabs (Figma 3579:64204, the header standard's pills):
 * Main first and the default (`useRecordTab`, `?tab=`), then Activity and
 * Documents — the other record pages' glyphs.
 */
export const DISPATCHER_DETAIL_TABS = [
  { value: "main", label: "Main", icon: IconPieChart01 },
  { value: "activity", label: "Activity", icon: IconSignal01 },
  { value: "documents", label: "Documents", icon: IconFile06 },
] as const satisfies readonly { value: string; label: string; icon: ComponentType }[];

export type DispatcherDetailTab = (typeof DISPATCHER_DETAIL_TABS)[number]["value"];

export const DISPATCHER_DETAIL_TAB_VALUES = DISPATCHER_DETAIL_TABS.map(
  (tab) => tab.value,
) as readonly DispatcherDetailTab[];
