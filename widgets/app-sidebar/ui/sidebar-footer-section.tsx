"use client";

import { ChevronRight } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { openSupportChat, useSupportUnreadCount } from "@/features/support-chat";
import { ScopedLink } from "@/shared/ui";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { SidebarFooter, useSidebar } from "@/shared/ui/components/sidebar";

import {
  NAV_ROW_CHEVRON_CLASS,
  NAV_ROW_CLASS,
  NAV_ROW_ICON_CLASS,
  NAV_ROW_LABEL_CLASS,
  NAV_ROW_LEAD_CLASS,
  NAV_SUB_ITEM_CLASS,
  RAIL_BUTTON_CLASS,
  RAIL_FLYOUT_ITEM_CLASS,
  RAIL_ICON_CLASS,
} from "../lib/nav-styles";
import type { NavFooterGroup, NavFooterItem } from "../model/nav-types";
import { NavElbow } from "./nav-elbow";
import { NavUser } from "./nav-user";

export type SidebarUserPayload = {
  name: string;
  email: string;
  avatar: string;
};

type SidebarFooterSectionProps = {
  navFooter: NavFooterGroup;
  userData: SidebarUserPayload | null;
  onReportBug: () => void;
};

/** Footer rows carry no pin affordance, so they use the sub-item lane without the pin gutter. */
const footerItemClassName = cn(NAV_SUB_ITEM_CLASS, "pr-3");

/**
 * Unread replies waiting in the support chat. Same chip as the chat rail's
 * per-channel counter (`app-chat-channel-row`) so unread reads the same
 * everywhere; local to this widget because that one is inline too.
 */
const UnreadBadge = ({ count, className }: { count: number; className?: string }) => {
  if (count <= 0) return null;

  return (
    <span
      aria-label={`${count} unread support ${count === 1 ? "reply" : "replies"}`}
      className={cn(
        "ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold leading-[14px] text-white",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
};

const renderFooterItem = (
  item: NavFooterItem,
  runAction: (item: NavFooterItem) => void,
  supportUnread: number,
) => {
  const body = (() => {
    if (item.action) {
      return (
        <button type="button" onClick={() => runAction(item)} className={footerItemClassName}>
          <span className="truncate">{item.title}</span>
          {item.action === "support" ? <UnreadBadge count={supportUnread} /> : null}
        </button>
      );
    }

    if (item.disabled || !item.url) {
      return (
        <span
          aria-disabled
          className={cn(footerItemClassName, "cursor-not-allowed opacity-50 hover:bg-transparent")}
        >
          <span className="truncate">{item.title}</span>
        </span>
      );
    }

    // An external url passes through `ScopedLink` untouched; it only needs the new tab.
    const isExternal = item.url.startsWith("http");

    return (
      <ScopedLink
        href={item.url}
        className={footerItemClassName}
        {...(isExternal && { target: "_blank", rel: "noopener noreferrer" })}
      >
        <span className="truncate">{item.title}</span>
      </ScopedLink>
    );
  })();

  return (
    <li key={item.title} className="relative pl-4">
      <NavElbow />
      {body}
    </li>
  );
};

export const SidebarFooterSection = ({
  navFooter,
  userData,
  onReportBug,
}: SidebarFooterSectionProps) => {
  const { state, isMobile } = useSidebar();
  const isRail = state === "collapsed" && !isMobile;
  const supportUnread = useSupportUnreadCount();

  /**
   * Report Bug opens a dialog whose state lives in `AppSidebar`, so it arrives
   * as a prop. The support chat is global SDK state with nothing to lift, so it
   * is opened here instead of being drilled through another callback.
   */
  const runAction = (item: NavFooterItem) => {
    if (item.action === "report-bug") onReportBug();
    else if (item.action === "support") openSupportChat();
  };

  const first = navFooter.items[0];
  const GroupIcon = navFooter.groupIcon ?? first?.icon;

  if (isRail) {
    return (
      <SidebarFooter className="items-center gap-5 border-t border-border px-5 py-3">
        {first && GroupIcon ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={
                  supportUnread > 0
                    ? `${navFooter.title} (${supportUnread} unread support)`
                    : navFooter.title
                }
                className={cn(RAIL_BUTTON_CLASS, "relative")}
              >
                <GroupIcon className={RAIL_ICON_CLASS} aria-hidden />
                {/* No room for a count on the rail — a dot still says "go look".
                    Shaped like the live-board telegram dot, but on the tokens:
                    `bg-destructive` over its raw `bg-red-500`, and the ring is
                    `ring-sidebar` because that is what the rail sits on
                    (`--background` and `--sidebar` diverge in dark mode). */}
                {supportUnread > 0 ? (
                  <span
                    aria-hidden
                    className="absolute right-1 top-1 h-2 w-2 rounded-full bg-destructive ring-2 ring-sidebar"
                  />
                ) : null}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="right"
              align="end"
              sideOffset={8}
              className="min-w-[200px] rounded-xl p-1"
            >
              {navFooter.items.map((item) =>
                item.url && !item.disabled ? (
                  <DropdownMenuItem key={item.title} asChild className={RAIL_FLYOUT_ITEM_CLASS}>
                    <ScopedLink
                      href={item.url}
                      {...(item.url.startsWith("http") && {
                        target: "_blank",
                        rel: "noopener noreferrer",
                      })}
                    >
                      <span className="truncate">{item.title}</span>
                    </ScopedLink>
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    key={item.title}
                    disabled={item.disabled}
                    className={RAIL_FLYOUT_ITEM_CLASS}
                    onSelect={() => runAction(item)}
                  >
                    <span className="truncate">{item.title}</span>
                    {item.action === "support" ? <UnreadBadge count={supportUnread} /> : null}
                  </DropdownMenuItem>
                ),
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}

        {userData ? <NavUser user={userData} /> : null}
      </SidebarFooter>
    );
  }

  return (
    <SidebarFooter className="gap-3 border-t border-border p-3">
      {first && GroupIcon ? (
        <Collapsible className="group/collapsible">
          <CollapsibleTrigger className={NAV_ROW_CLASS}>
            <span className={NAV_ROW_LEAD_CLASS}>
              <GroupIcon className={NAV_ROW_ICON_CLASS} aria-hidden />
              <span className={NAV_ROW_LABEL_CLASS}>{navFooter.title}</span>
            </span>
            {/* The group starts collapsed, so the badge has to surface here too —
                on the Support row alone it would be hidden until someone expands. */}
            <UnreadBadge count={supportUnread} className="mr-1" />
            <ChevronRight className={NAV_ROW_CHEVRON_CLASS} aria-hidden />
          </CollapsibleTrigger>

          <CollapsibleContent>
            <ul className="relative ml-[22px] flex flex-col">
              <span
                aria-hidden
                className="pointer-events-none absolute left-0 top-0 h-[calc(100%-18px)] w-px bg-border"
              />
              {navFooter.items.map((item) => renderFooterItem(item, runAction, supportUnread))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      ) : null}

      {userData ? <NavUser user={userData} /> : null}
    </SidebarFooter>
  );
};
