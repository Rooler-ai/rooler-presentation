"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";

import type { SectionRouteTabsVariant } from "@/shared/ui/section-route-tabs";

import { SectionTableCommandBar } from "../ui/section-table-command-bar";

export type TabbedTableTab<T extends string> = {
  value: T;
  label: string;
  /** Row count beside the label, forwarded to `SectionRouteTabs`. */
  count?: number;
};

export type UseTabbedTableToolbarProps<T extends string> = {
  /** Query param carrying the active tab. */
  param: string;
  tabs: readonly TabbedTableTab<T>[];
  activeTab: T;
  ariaLabel: string;
  /** Defaults to pills; pass `"underline"` for a quieter in-table filter row. */
  variant?: SectionRouteTabsVariant;
  /** See `SectionTableCommandBar` — the toolbar fills the row, its left cluster beside the tabs. */
  stretchToolbar?: boolean;
};

/**
 * Same command bar, for sections whose tabs swap a table on **one** route
 * rather than navigating between routes — the active tab comes from `?<param>=`
 * instead of the pathname.
 *
 * Every other query param is preserved across a switch, so an open detail
 * (`?call=<uuid>`) survives.
 */
/**
 * The tab hrefs alone — for a layout that puts the tabs on their own row
 * instead of sharing one with the toolbar (the load board, whose totals strip
 * sits between the two). Same `?<param>=` deep-linking, same preservation of
 * every other query param.
 */
export function useTabbedTableTabs<T extends string>({
  param,
  tabs,
  activeTab,
}: Pick<UseTabbedTableToolbarProps<T>, "param" | "tabs" | "activeTab">) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  const buildHref = React.useCallback(
    (tab: T) => {
      const params = new URLSearchParams(search);
      params.set(param, tab);
      return `${pathname}?${params.toString()}`;
    },
    [pathname, search, param],
  );

  // Spread, not `{href, label}`: a tab may carry a `count` (and anything else
  // `SectionRouteTab` grows), and rebuilding the object by hand silently dropped it.
  const tabItems = React.useMemo(
    () => tabs.map((t) => ({ ...t, href: buildHref(t.value) })),
    [tabs, buildHref],
  );

  return { tabItems, activeHref: buildHref(activeTab) };
}

export function useTabbedTableToolbar<T extends string>({
  param,
  tabs,
  activeTab,
  ariaLabel,
  variant,
  stretchToolbar,
}: UseTabbedTableToolbarProps<T>) {
  const { tabItems, activeHref } = useTabbedTableTabs({ param, tabs, activeTab });

  return React.useCallback(
    (toolbar: React.ReactNode) => (
      <SectionTableCommandBar
        tabItems={tabItems}
        activeHref={activeHref}
        variant={variant}
        aria-label={ariaLabel}
        stretchToolbar={stretchToolbar}
      >
        {toolbar}
      </SectionTableCommandBar>
    ),
    [tabItems, activeHref, ariaLabel, variant, stretchToolbar],
  );
}
