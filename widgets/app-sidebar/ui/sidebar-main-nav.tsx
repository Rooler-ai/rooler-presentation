"use client";

import { ChevronRight } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { ScopedLink } from "@/shared/ui";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { SidebarContent, useSidebar } from "@/shared/ui/components/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import { isNavItemActive } from "../lib/is-nav-item-active";
import {
  NAV_ACTIVE_CLASS,
  NAV_ROW_CHEVRON_CLASS,
  NAV_ROW_CLASS,
  NAV_ROW_ICON_CLASS,
  NAV_ROW_LABEL_CLASS,
  NAV_ROW_LEAD_CLASS,
  RAIL_BUTTON_CLASS,
  RAIL_ICON_CLASS,
} from "../lib/nav-styles";
import type { NavSource } from "../model/use-active-nav-source";

import type { NavMainGroup } from "../model/nav-types";
import { NavRailFlyout } from "./nav-rail-flyout";
import { NavRowBadge, NavSubList, useCompanyHint, type NavSubItemView } from "./nav-sub-list";

/** A bulk open/close command; bumping `version` re-applies it over manual toggles. */
export type NavBulkOverride = {
  mode: "expand" | "collapse";
  version: number;
};

type SidebarMainNavProps = {
  groups: NavMainGroup[];
  /** App-relative (org segment stripped), like the items' `url`s it is matched against. */
  pathname: string;
  /**
   * Collapse-all / expand-all from the header. The groups are uncontrolled
   * Collapsibles, so the command lands by remounting them (the version in the
   * key) with the forced `defaultOpen` — individual toggling keeps working
   * until the next command.
   */
  bulkOverride?: NavBulkOverride | null;
  isPinned: (key: string) => boolean;
  onTogglePin: (key: string) => void;
  /** The copy that owns the active highlight for a route (pinned twins default to the nav tree). */
  getSource: (url: string) => NavSource;
  /** Records a click here so the nav-tree copy — not a pinned twin — keeps the highlight. */
  onNavigate: (url: string) => void;
};

export const SidebarMainNav = ({
  groups,
  pathname,
  bulkOverride,
  isPinned,
  onTogglePin,
  getSource,
  onNavigate,
}: SidebarMainNavProps) => {
  const { state, isMobile } = useSidebar();
  // The mobile sheet always shows the full menu; only the desktop pane collapses to a rail.
  const isRail = state === "collapsed" && !isMobile;
  const needsCompanyHint = useCompanyHint();

  return (
    <SidebarContent
      className={cn(
        /* `scrollbar-hide`: the pane scrolls, but without the bar — otherwise
           the moment the nav overflows, the ~11px thin scrollbar steals width
           and every row visibly shifts left. */
        "gap-0.5 scrollbar-hide",
        isRail ? "items-center p-3" : "p-3",
        /* The rail scrolls too. `SidebarContent` ships
           `group-data-[collapsible=icon]:overflow-hidden`, which on a short
           screen simply cuts off every group past the fold with no way to
           reach it — `overflow-auto` under the same variant replaces it (the
           merge drops the shipped one), and the x axis stays hidden so a 68px
           column never grows a horizontal bar. Flyouts and tooltips are
           portalled, so nothing here clips them. */
        "group-data-[collapsible=icon]:overflow-auto group-data-[collapsible=icon]:overflow-x-hidden",
      )}
    >
      {groups.map((group) => {
        const first = group.items[0];
        if (!first) return null;

        const activeItem = group.items.find((item) =>
          isNavItemActive(pathname, item.url, item.activePathPrefix, item.activeExact),
        );
        // The open route lives in this group — used to auto-expand it, whichever copy was clicked.
        const routeInGroup = Boolean(activeItem);
        // ...but the highlight shows only when the nav-tree copy, not a pinned twin, is in play.
        const isGroupActive = activeItem ? getSource(activeItem.url) === "nav" : false;
        const GroupIcon = group.groupIcon ?? first.icon;
        const isSingle = group.items.length === 1 && !group.forceCollapsible;

        const subItems: NavSubItemView[] = group.items.map((item) => ({
          key: item.url,
          title: item.title,
          url: item.url,
          locked: Boolean(item.locked),
          singleCompany: Boolean(item.singleCompany),
          badge: item.badge,
          isActive:
            isNavItemActive(pathname, item.url, item.activePathPrefix, item.activeExact) &&
            getSource(item.url) === "nav",
        }));

        if (isRail) {
          // No colour shift on the active icon — Figma signals selection with the raised card.
          const railIcon = <GroupIcon className={RAIL_ICON_CLASS} aria-hidden />;

          // One destination — go straight there; the label only needs to surface on hover.
          if (isSingle) {
            return (
              <Tooltip key={group.title}>
                <TooltipTrigger asChild>
                  <ScopedLink
                    href={first.url}
                    aria-label={group.title}
                    onClick={() => onNavigate(first.url)}
                    className={cn(RAIL_BUTTON_CLASS, isGroupActive && NAV_ACTIVE_CLASS)}
                  >
                    {railIcon}
                  </ScopedLink>
                </TooltipTrigger>
                <TooltipContent side="right">{group.title}</TooltipContent>
              </Tooltip>
            );
          }

          return (
            <NavRailFlyout
              key={group.title}
              title={group.title}
              items={subItems}
              onNavigate={onNavigate}
              trigger={
                <button
                  type="button"
                  aria-label={group.title}
                  className={cn(RAIL_BUTTON_CLASS, isGroupActive && NAV_ACTIVE_CLASS)}
                >
                  {railIcon}
                </button>
              }
            />
          );
        }

        if (isSingle) {
          return (
            <ScopedLink
              key={group.title}
              href={first.url}
              onClick={() => onNavigate(first.url)}
              className={cn(NAV_ROW_CLASS, isGroupActive && NAV_ACTIVE_CLASS)}
            >
              <span className={NAV_ROW_LEAD_CLASS}>
                <GroupIcon className={NAV_ROW_ICON_CLASS} aria-hidden />
                <span className={NAV_ROW_LABEL_CLASS}>{group.title}</span>
              </span>
              <NavRowBadge locked={Boolean(first.locked)} companyHint={needsCompanyHint(first)} />
            </ScopedLink>
          );
        }

        return (
          <Collapsible
            key={`${group.title}:${bulkOverride?.version ?? 0}`}
            defaultOpen={bulkOverride ? bulkOverride.mode === "expand" : routeInGroup}
            className="group/collapsible shrink-0"
          >
            <CollapsibleTrigger className={NAV_ROW_CLASS}>
              <span className={NAV_ROW_LEAD_CLASS}>
                <GroupIcon className={NAV_ROW_ICON_CLASS} aria-hidden />
                <span className={NAV_ROW_LABEL_CLASS}>{group.title}</span>
              </span>
              <ChevronRight className={NAV_ROW_CHEVRON_CLASS} aria-hidden />
            </CollapsibleTrigger>

            <CollapsibleContent>
              <NavSubList
                items={subItems}
                isPinned={isPinned}
                onTogglePin={onTogglePin}
                onNavigate={onNavigate}
              />
            </CollapsibleContent>
          </Collapsible>
        );
      })}
    </SidebarContent>
  );
};
