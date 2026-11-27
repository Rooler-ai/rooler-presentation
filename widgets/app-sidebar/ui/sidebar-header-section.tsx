"use client";

import { SidebarHeader } from "@/shared/ui/components/sidebar";

import { SidebarBrandRow } from "./sidebar-brand-row";
import { SidebarPinnedSection } from "./sidebar-pinned-section";
import { SidebarSettingsRow } from "./sidebar-settings-row";
import type { NavSubItemView } from "./nav-sub-list";

export type SidebarHeaderSectionProps = {
  pinnedItems: NavSubItemView[];
  isPinned: (key: string) => boolean;
  onTogglePin: (key: string) => void;
  /** Records a click on a pinned row so it — not its nav-tree twin — keeps the highlight. */
  onNavigate: (url: string) => void;
  /** Opens the Menu settings drawer. */
  onOpenMenuSettings: () => void;
  /** Collapse-all / expand-all for the nav sections. */
  onToggleCollapseAll: () => void;
  allCollapsed: boolean;
};

export const SidebarHeaderSection = ({
  pinnedItems,
  isPinned,
  onTogglePin,
  onNavigate,
  onOpenMenuSettings,
  onToggleCollapseAll,
  allCollapsed,
}: SidebarHeaderSectionProps) => (
  <SidebarHeader className="gap-0 p-0">
    <SidebarBrandRow />
    <SidebarSettingsRow
      onOpen={onOpenMenuSettings}
      onToggleCollapseAll={onToggleCollapseAll}
      allCollapsed={allCollapsed}
    />
    <SidebarPinnedSection
      items={pinnedItems}
      isPinned={isPinned}
      onTogglePin={onTogglePin}
      onNavigate={onNavigate}
    />
  </SidebarHeader>
);
