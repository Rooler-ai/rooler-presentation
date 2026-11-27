"use client";

import { useState, type ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { ScopedLink } from "@/shared/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import {
  NAV_ACTIVE_CLASS,
  RAIL_FLYOUT_ITEM_CLASS,
  RAIL_FLYOUT_TITLE_CLASS,
} from "../lib/nav-styles";

import { NavRowBadge, useCompanyHint, type NavSubItemView } from "./nav-sub-list";

type NavRailFlyoutProps = {
  /** The rail button. Rendered as the dropdown trigger. */
  trigger: ReactNode;
  /**
   * Group name. Heads the panel (Figma 85:5437) and labels the rail icon on
   * hover. Collapsed, the rail is icons only, so without it the panel is a list
   * of destinations with nothing saying which group they belong to.
   */
  title: string;
  items: NavSubItemView[];
  /** Records which copy of the route was opened so only it keeps the active highlight. */
  onNavigate?: (url: string) => void;
};

/**
 * Collapsed-rail submenu: click an icon, the group's items open to the right.
 * Click rather than hover — the panel holds links, and a hover panel that vanishes
 * as you travel toward it is a well-known way to lose a click.
 *
 * Hovering names the group, exactly as a single-destination rail icon does, so
 * every icon in the rail answers "what is this?" the same way whether or not it
 * has a submenu.
 */
export const NavRailFlyout = ({ trigger, title, items, onNavigate }: NavRailFlyoutProps) => {
  const [open, setOpen] = useState(false);
  const needsCompanyHint = useCompanyHint();

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
        </TooltipTrigger>
        {/* Open, the panel carries the group name in its own heading, and the
            pointer is still on the trigger — so the tooltip would sit beside it
            repeating itself. Drop it for as long as the panel is up. */}
        {open ? null : <TooltipContent side="right">{title}</TooltipContent>}
      </Tooltip>

      <DropdownMenuContent
        side="right"
        align="start"
        sideOffset={8}
        className="min-w-[200px] rounded-xl p-1"
      >
        <DropdownMenuLabel className={RAIL_FLYOUT_TITLE_CLASS}>{title}</DropdownMenuLabel>
        {items.map((item) => (
          <DropdownMenuItem key={item.url} asChild>
            <ScopedLink
              href={item.url}
              onClick={() => onNavigate?.(item.url)}
              className={cn(RAIL_FLYOUT_ITEM_CLASS, item.isActive && NAV_ACTIVE_CLASS)}
            >
              <span className="truncate">{item.title}</span>
              <NavRowBadge
                locked={item.locked}
                companyHint={needsCompanyHint(item)}
                badge={item.badge}
              />
            </ScopedLink>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
