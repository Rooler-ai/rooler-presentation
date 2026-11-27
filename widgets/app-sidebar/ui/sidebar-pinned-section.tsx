"use client";

import { ChevronRight } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { useSidebar } from "@/shared/ui/components/sidebar";

import {
  NAV_ACTIVE_CLASS,
  NAV_ROW_CHEVRON_CLASS,
  NAV_ROW_CLASS,
  NAV_ROW_ICON_CLASS,
  NAV_ROW_LABEL_CLASS,
  NAV_ROW_LEAD_CLASS,
  RAIL_BAND_CLASS,
  RAIL_BUTTON_CLASS,
  RAIL_ICON_CLASS,
} from "../lib/nav-styles";
import { NavRailFlyout } from "./nav-rail-flyout";
import { NavSubList, type NavSubItemView } from "./nav-sub-list";
import { Pin02Icon } from "./pin-02-icon";

type SidebarPinnedSectionProps = {
  items: NavSubItemView[];
  isPinned: (key: string) => boolean;
  onTogglePin: (key: string) => void;
  /** Records a click here so the pinned copy — not its nav-tree twin — owns the highlight. */
  onNavigate: (url: string) => void;
};

export const SidebarPinnedSection = ({
  items,
  isPinned,
  onTogglePin,
  onNavigate,
}: SidebarPinnedSectionProps) => {
  const { state, isMobile } = useSidebar();
  const isRail = state === "collapsed" && !isMobile;

  // Nothing pinned yet — don't spend a section on an empty list.
  if (!items.length) return null;

  if (isRail) {
    // Selected only while the open page is one of the pinned ones — not permanently.
    const isPinnedRouteOpen = items.some((item) => item.isActive);

    return (
      <div className={RAIL_BAND_CLASS}>
        <NavRailFlyout
          title="Pinned"
          items={items}
          onNavigate={onNavigate}
          trigger={
            <button
              type="button"
              aria-label={`Pinned (${items.length})`}
              className={cn(RAIL_BUTTON_CLASS, isPinnedRouteOpen && NAV_ACTIVE_CLASS)}
            >
              <Pin02Icon className={RAIL_ICON_CLASS} />
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="border-b border-border p-3">
      <Collapsible defaultOpen className="group/collapsible">
        <CollapsibleTrigger className={NAV_ROW_CLASS}>
          <span className={NAV_ROW_LEAD_CLASS}>
            <Pin02Icon className={NAV_ROW_ICON_CLASS} />
            <span className={NAV_ROW_LABEL_CLASS}>Pinned ({items.length})</span>
          </span>
          <ChevronRight className={NAV_ROW_CHEVRON_CLASS} aria-hidden />
        </CollapsibleTrigger>

        <CollapsibleContent>
          <NavSubList
            items={items}
            isPinned={isPinned}
            onTogglePin={onTogglePin}
            onNavigate={onNavigate}
            variant="pinned"
          />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
};
