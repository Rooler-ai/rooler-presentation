"use client";

import type { ReactNode } from "react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { PillTabs } from "@/shared/ui/pill-tabs";

import type { ActivityFeedFilter } from "./types";

export interface ActivityFeedSectionProps<TFilter extends string> {
  /** Defaults to "Activity". */
  title?: string;
  /** A tertiary explainer under the title — left out when empty. */
  subtitle?: string | null;
  /** Right of the title — the claim page's "Add activity" button. */
  action?: ReactNode;
  /** The filter chips with counts; omitted (or empty) → no filter row. */
  filters?: readonly ActivityFeedFilter<TFilter>[];
  filter?: TFilter;
  onFilterChange?: (value: TFilter) => void;
  isLoading: boolean;
  /** Shown instead of the feed when set — the empty state's line. */
  emptyText?: string | null;
  /** Older entries wait behind "Load more". */
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
  /** The feed — usually an `ActivityFeedList`. */
  children: ReactNode;
  className?: string;
}

/**
 * An Activity block's frame (Figma 5469:91923): the title (and an explainer,
 * and an action on its right — Figma 5882:93513), the filter chips with counts, then the feed — skeleton cards while it loads,
 * a tertiary line when empty — and a "Load more" button under it.
 */
export function ActivityFeedSection<TFilter extends string>({
  title = "Activity",
  subtitle,
  action,
  filters,
  filter,
  onFilterChange,
  isLoading,
  emptyText,
  hasMore = false,
  isLoadingMore = false,
  onLoadMore,
  children,
  className,
}: ActivityFeedSectionProps<TFilter>) {
  return (
    <section className={cn("flex flex-col gap-3 bg-surface p-3", className)}>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col">
            <h2 className="text-lg/6.5 font-medium text-label">{title}</h2>
            {subtitle ? (
              <p className="text-sm/5 font-medium text-label-tertiary">{subtitle}</p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
        {filters?.length && filter !== undefined && onFilterChange ? (
          <PillTabs
            ariaLabel={`${title} filter`}
            className="self-start"
            items={filters.map((item) => ({
              value: item.value,
              label: item.label,
              count: item.count,
              // The frame's chip: tertiary on the active white tab, white on the track.
              countClassName:
                item.value === filter ? "bg-surface-tertiary text-label" : "bg-surface text-label",
            }))}
            value={filter}
            onChange={onFilterChange}
          />
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-36 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
      ) : emptyText ? (
        <p className="text-sm/5 font-medium text-label-tertiary">{emptyText}</p>
      ) : (
        children
      )}

      {hasMore && !isLoading && onLoadMore ? (
        <Button
          variant="outline"
          className="self-center text-primary"
          onClick={onLoadMore}
          disabled={isLoadingMore}
        >
          {isLoadingMore ? "Loading…" : "Load more"}
        </Button>
      ) : null}
    </section>
  );
}
