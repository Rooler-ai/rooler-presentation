"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import FeedbackDialog, { useFeedbackDialog } from "@/widgets/feedback";
import { useMe } from "@/entities/user";
import { filterByFeatures, useFeatureAccessLookup } from "@/shared/feature-access";
import { hasAnyPermission, usePermissions } from "@/shared/rbac";
import { appRelativePathname } from "@/shared/tenancy";
import { Sidebar, SidebarRail } from "@/shared/ui/components/sidebar";

import { applyMenuSettings } from "./lib/apply-menu-settings";
import { buildNavData } from "./lib/build-nav-data";
import { isNavItemActive } from "./lib/is-nav-item-active";
import { useActiveNavSource } from "./model/use-active-nav-source";
import { useMenuSettings } from "./model/use-menu-settings";
import { usePinnedNavItems } from "./model/use-pinned-nav-items";
import { useSafetyNavBadges } from "./model/use-safety-nav-badges";
import { MenuSettingsDrawer } from "./ui/menu-settings-drawer";
import { SidebarFooterSection } from "./ui/sidebar-footer-section";
import { SidebarHeaderSection } from "./ui/sidebar-header-section";
import { SidebarMainNav, type NavBulkOverride } from "./ui/sidebar-main-nav";
import type { NavSubItemView } from "./ui/nav-sub-list";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  // The nav's urls are app-relative, so the active match drops the org segment.
  const pathname = appRelativePathname(usePathname());
  const { user } = useMe();
  const granted = usePermissions();
  const feedbackDialog = useFeedbackDialog();
  const { pinnedKeys, isPinned, togglePin } = usePinnedNavItems(user?.uuid ?? null);
  const { getSource, markNavigated } = useActiveNavSource();
  const { settings: menuSettings, save: saveMenuSettings } = useMenuSettings(user?.uuid ?? null);
  const [menuSettingsOpen, setMenuSettingsOpen] = React.useState(false);
  // Collapse-all / expand-all: each press flips the mode and bumps the version
  // so the command re-applies even after individual groups were toggled. The
  // first press expands — the default nav is already mostly collapsed (only
  // the active route's section is open), so starting with collapse would look
  // like a dead button.
  const [bulkNav, setBulkNav] = React.useState<NavBulkOverride | null>(null);
  const toggleCollapseAll = React.useCallback(() => {
    setBulkNav((prev) => ({
      mode: prev?.mode === "expand" ? "collapse" : "expand",
      version: (prev?.version ?? 0) + 1,
    }));
  }, []);

  const data = React.useMemo(() => buildNavData(), []);
  const navBadges = useSafetyNavBadges();

  const userData = React.useMemo(() => {
    if (!user) return null;

    return {
      name:
        user.full_name || `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.email,
      email: user.email,
      // From the context; an avatar change writes it there (`syncAvatarToContext`).
      avatar: user.avatar_url || "",
    };
  }, [user]);

  // Permissive while auth/me is loading (`hasAnyPermission` treats `undefined`
  // as "allow") — the route guards still hold the line. Once resolved, items the
  // user can't read drop out, and a group with nothing left disappears with them.
  // Feature access on top (ADR 0005): an unreleased feature drops its entry,
  // a plan-locked one stays with a lock badge — the page behind it shows the
  // upgrade screen. Fails closed while the cache resolves (the tenant layout
  // seeds it on the server, so that is not a visible state).
  const featureAccess = useFeatureAccessLookup();
  const navMain = React.useMemo(
    () =>
      filterByFeatures(
        data.navMain.filter((group) => hasAnyPermission(granted, group.requiredPermissions)),
        featureAccess,
      )
        .map((group) => ({
          ...group,
          items: filterByFeatures(
            group.items.filter((item) => hasAnyPermission(granted, item.requiredPermissions)),
            featureAccess,
          ).map((item) => {
            const withLock = group.locked ? { ...item, locked: item.locked ?? group.locked } : item;
            const badge = navBadges.get(item.url);
            return badge ? { ...withLock, badge } : withLock;
          }),
        }))
        .filter((group) => group.items.length > 0),
    [data.navMain, granted, featureAccess, navBadges],
  );

  // The footer has no permissions, only feature access: a gated entry (the
  // "What's new" link) drops out until the company has the feature.
  const navFooter = React.useMemo(
    () => ({
      ...data.navFooter,
      items: filterByFeatures(data.navFooter.items, featureAccess).filter((item) => !item.locked),
    }),
    [data.navFooter, featureAccess],
  );

  // User's Menu settings (order + visibility) on top of the RBAC-filtered nav.
  // The drawer edits against `navMain` so hidden entries stay listed there.
  const visibleNavMain = React.useMemo(
    () => applyMenuSettings(navMain, menuSettings),
    [navMain, menuSettings],
  );

  /** Pins render in the order they were pinned; keys that no longer resolve are dropped. */
  const pinnedItems = React.useMemo<NavSubItemView[]>(() => {
    const itemsByKey = new Map(
      navMain.flatMap((group) => group.items).map((item) => [item.url, item] as const),
    );

    return pinnedKeys.flatMap((key) => {
      const item = itemsByKey.get(key);
      if (!item) return [];

      return [
        {
          key,
          title: item.title,
          url: item.url,
          locked: Boolean(item.locked),
          badge: item.badge,
          // A pinned route only lights up here when this is the copy the user last opened;
          // otherwise the highlight stays on its home in the nav tree below.
          isActive:
            isNavItemActive(pathname, item.url, item.activePathPrefix, item.activeExact) &&
            getSource(item.url) === "pinned",
        },
      ];
    });
  }, [navMain, pinnedKeys, pathname, getSource]);

  return (
    // Collapsing to a 68px icon rail (Figma 85:5387), not off-canvas — the nav stays reachable.
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeaderSection
        pinnedItems={pinnedItems}
        isPinned={isPinned}
        onTogglePin={togglePin}
        onNavigate={(url) => markNavigated(url, "pinned")}
        onOpenMenuSettings={() => setMenuSettingsOpen(true)}
        onToggleCollapseAll={toggleCollapseAll}
        allCollapsed={bulkNav ? bulkNav.mode === "collapse" : true}
      />
      <SidebarMainNav
        groups={visibleNavMain}
        bulkOverride={bulkNav}
        pathname={pathname}
        isPinned={isPinned}
        onTogglePin={togglePin}
        getSource={getSource}
        onNavigate={(url) => markNavigated(url, "nav")}
      />
      <SidebarFooterSection
        navFooter={navFooter}
        userData={userData}
        onReportBug={() => feedbackDialog.openDialog()}
      />
      <SidebarRail />

      <FeedbackDialog open={feedbackDialog.open} onOpenChange={feedbackDialog.setOpen} />

      <MenuSettingsDrawer
        open={menuSettingsOpen}
        onOpenChange={setMenuSettingsOpen}
        groups={navMain}
        settings={menuSettings}
        onSave={saveMenuSettings}
      />
    </Sidebar>
  );
}
