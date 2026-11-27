import type { ComponentType } from "react";

import type { SopDetail } from "@/entities/sop";
import {
  IconCalendar,
  IconClockRewind,
  IconFile06,
  IconUserCheck01,
  IconUsers01,
} from "@/shared/ui/icons";

/**
 * The SOP page's tabs (`?tab=`, `useRecordTab`): Read first and the default,
 * then History, Audience and Acknowledgments (phase 2), and Duties (phase 4:
 * the SOP's recurring duties, seen by every reader). Not every reader sees
 * every tab — `sopDetailTabsFor`.
 */
export const SOP_DETAIL_TABS = [
  { value: "read", label: "Read", icon: IconFile06 },
  { value: "history", label: "History", icon: IconClockRewind },
  { value: "audience", label: "Audience", icon: IconUsers01 },
  { value: "acknowledgments", label: "Acknowledgments", icon: IconUserCheck01 },
  { value: "duties", label: "Duties", icon: IconCalendar },
] as const satisfies readonly { value: string; label: string; icon: ComponentType }[];

export type SopDetailTab = (typeof SOP_DETAIL_TABS)[number]["value"];

export const SOP_DETAIL_TAB_VALUES = SOP_DETAIL_TABS.map(
  (tab) => tab.value,
) as readonly SopDetailTab[];

/**
 * The tabs this reader sees: Audience for an editor, or for a reader when the
 * read names one; Acknowledgments for editors only (the roster answers 403
 * to anyone else).
 */
export function sopDetailTabsFor(
  sop: Pick<SopDetail, "can_edit" | "audience">,
): readonly (typeof SOP_DETAIL_TABS)[number][] {
  return SOP_DETAIL_TABS.filter((tab) => {
    if (tab.value === "audience") return sop.can_edit || Boolean(sop.audience);
    if (tab.value === "acknowledgments") return sop.can_edit;
    return true;
  });
}
