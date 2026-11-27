"use client";

import { cn } from "@/shared/lib/cn";
import { useSidebar } from "@/shared/ui/components/sidebar";
import {
  IconChevronRight,
  IconExpand06,
  IconExpand06Outward,
  IconSettings01,
} from "@/shared/ui/icons";

/**
 * The Menu-settings entry point: a card hanging under the company row —
 * bordered on three sides with the bottom corners rounded, so it reads as
 * attached to the strip above. Expanded it carries the label and chevron
 * (Figma 3544:62324); collapsed it shrinks to the bare gear in the same
 * hanging card (Figma 3598:65666).
 */
export type SidebarSettingsRowProps = {
  onOpen: () => void;
  /** Collapse all / expand all nav sections (Figma 1841:145338). */
  onToggleCollapseAll: () => void;
  /** Whether the last bulk action collapsed — flips the button's label. */
  allCollapsed: boolean;
};

export const SidebarSettingsRow = ({
  onOpen,
  onToggleCollapseAll,
  allCollapsed,
}: SidebarSettingsRowProps) => {
  const { state, isMobile } = useSidebar();
  const isRail = state === "collapsed" && !isMobile;

  if (isRail) {
    return (
      <div className="flex shrink-0 justify-center px-5">
        <button
          type="button"
          aria-label="Menu settings"
          onClick={onOpen}
          className="flex h-8 shrink-0 items-center rounded-b-xl border-x border-b border-border p-2 text-label-secondary outline-none transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <IconSettings01 className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex shrink-0 gap-1.5 px-4">
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "flex h-8 min-w-0 flex-1 items-center justify-between gap-2 rounded-b-xl border-x border-b border-border pl-2.5 pr-2",
          "text-sm font-medium text-label-secondary outline-none transition-colors",
          "hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring",
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <IconSettings01 className="size-4 shrink-0" />
          <span className="truncate">Settings</span>
        </span>
        <IconChevronRight className="size-4 shrink-0" />
      </button>
      <button
        type="button"
        onClick={onToggleCollapseAll}
        aria-label={allCollapsed ? "Expand all sections" : "Collapse all sections"}
        title={allCollapsed ? "Expand all" : "Collapse all"}
        className="flex h-8 shrink-0 items-center rounded-b-xl border-x border-b border-border p-2 text-label-secondary outline-none transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
      >
        {/* Both glyphs stay mounted; the active one rotates in while the other
            spins out — a plain CSS cross-fade, no animation library needed. */}
        <span className="relative size-4">
          <IconExpand06Outward
            className={cn(
              "absolute inset-0 size-4 transition-all duration-200 ease-out",
              allCollapsed ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0",
            )}
          />
          <IconExpand06
            className={cn(
              "absolute inset-0 size-4 transition-all duration-200 ease-out",
              allCollapsed ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100",
            )}
          />
        </span>
      </button>
    </div>
  );
};
