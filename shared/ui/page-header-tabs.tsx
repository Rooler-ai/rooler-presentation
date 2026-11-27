"use client";

import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { SectionRouteTabs, type SectionRouteTab } from "@/shared/ui/section-route-tabs";

/** The tab row's inset inside a page header: 12px at the sides, 12px under the pills (Figma 6072:93415). */
const ROW_CLASS = "px-3 pb-3";

/**
 * The tabs of a page header — what `DetailPageHeader` / `SectionPageHeader`
 * take as `tabs`: 36px card pills (`?tab=` or sub-route links) in the
 * header's white block under the title row. A header with tabs draws no rule;
 * the body's 4px of secondary background separates the two (the page header
 * standard, docs/guides/detail-view-standard.md; Figma 6072:93415).
 */
export function PageHeaderTabs({
  label,
  tabs,
  activeHref,
  className,
}: {
  /** Names the row for screen readers ("Claim sections"). */
  label: string;
  tabs: SectionRouteTab[];
  /** The active tab's href when the tabs are `?tab=` links on one page; by pathname otherwise. */
  activeHref?: string;
  className?: string;
}) {
  return (
    <SectionRouteTabs
      aria-label={label}
      variant="card"
      tabs={tabs}
      activeHref={activeHref}
      className={cn(ROW_CLASS, className)}
    />
  );
}

/** The tab row while the page loads, at its real height. */
export function PageHeaderTabsSkeleton({ count }: { count: number }) {
  return (
    <div aria-hidden className={cn("flex gap-2", ROW_CLASS)}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-9 w-24 rounded-xl" />
      ))}
    </div>
  );
}
