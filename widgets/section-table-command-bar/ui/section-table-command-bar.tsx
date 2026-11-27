"use client";

import type * as React from "react";

import { cn } from "@/shared/lib/cn";
import {
  SectionRouteTabs,
  type SectionRouteTab,
  type SectionRouteTabsVariant,
} from "@/shared/ui/section-route-tabs";

type SectionTableCommandBarProps = {
  /** Pre-built tabs — callers get these from one of this widget's hooks. */
  tabItems: SectionRouteTab[];
  /**
   * Exact href of the active tab. Omit when the route decides (tabs are
   * distinct paths); pass it when a query param decides instead.
   */
  activeHref?: string;
  /** Defaults to the pill look used for route-level section navigation. */
  variant?: SectionRouteTabsVariant;
  "aria-label": string;
  children: React.ReactNode;
  className?: string;
  /**
   * Let the table's toolbar fill the rest of the row instead of shrink-wrapping
   * at the right edge: its left cluster (filter button, quick filters) then sits
   * beside the tabs and its right cluster (search, settings, CTA) at the far
   * edge. Off by default — most sections put nothing on the toolbar's left.
   */
  stretchToolbar?: boolean;
};

/**
 * Purely presentational: section tabs on the left, the table's own toolbar
 * (search, settings, primary action) on the right — one row instead of two.
 * Building hrefs is the hooks' job, so route-based and `?tab=`-based sections
 * share this layout.
 */
export const SectionTableCommandBar = ({
  tabItems,
  activeHref,
  variant,
  "aria-label": ariaLabel,
  children,
  className,
  stretchToolbar = false,
}: SectionTableCommandBarProps) => (
  <div
    className={cn("flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2", className)}
  >
    <SectionRouteTabs
      className="shrink-0"
      aria-label={ariaLabel}
      tabs={tabItems}
      activeHref={activeHref}
      variant={variant}
    />
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2",
        stretchToolbar && "[&>*]:min-w-0 [&>*]:flex-1",
      )}
    >
      {children}
    </div>
  </div>
);
