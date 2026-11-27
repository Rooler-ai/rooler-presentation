"use client";

import { useMemo, useState, type ComponentType } from "react";
import type { QueryKey } from "@tanstack/react-query";

import {
  ActivityEntryCard,
  ActivityFeedList,
  ActivityFeedSection,
  type ActivityFeedFilter,
  type ActivityFeedItem,
} from "@/shared/ui/activity-feed";

import { useOwnerActivityQuery } from "../hooks/use-owner-activity-query";
import type { OwnerActivityCategory } from "../model/owner-activity";

/** A category with its rail glyph (what a screen reader hears is its label). */
export interface OwnerActivityCategoryDef<
  K extends string = string,
> extends OwnerActivityCategory<K> {
  icon: ComponentType<{ className?: string }>;
}

/**
 * A record's event log in the candidate / claim Activity design: filter
 * chips (All, then only the categories that have something — a chip with
 * nothing under it would be dead), a glyph rail beside one card per entry,
 * "Load more". The truck's and the inspection's Activity tabs; each page
 * passes its categories and its own query key.
 */
export function OwnerActivityFeed<K extends string>({
  ownerType,
  ownerUuid,
  queryKey,
  categories,
  filterable = true,
  className,
}: {
  ownerType: string;
  ownerUuid: string;
  queryKey: QueryKey;
  /** In chip order; the last is the catch-all (`match: null`). */
  categories: readonly OwnerActivityCategoryDef<K>[];
  /** False = no chips, as on the claim page's feed: the categories only pick the glyphs. */
  filterable?: boolean;
  className?: string;
}) {
  const feed = useOwnerActivityQuery({ ownerType, ownerUuid, queryKey, categories });
  const [selected, setSelected] = useState<"all" | K>("all");

  const filters = useMemo<ActivityFeedFilter<"all" | K>[]>(() => {
    const counts = new Map<K, number>();
    for (const entry of feed.entries)
      counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);
    return [
      { value: "all", label: "All", count: feed.entries.length },
      ...categories
        .filter((category) => counts.has(category.key))
        .map((category) => ({
          value: category.key,
          label: category.label,
          count: counts.get(category.key) ?? 0,
        })),
    ];
  }, [feed.entries, categories]);
  const filter = filters.some((item) => item.value === selected) ? selected : "all";

  const items = useMemo<ActivityFeedItem[]>(() => {
    const byKey = new Map(categories.map((category) => [category.key, category]));
    return feed.entries
      .filter((entry) => filter === "all" || entry.category === filter)
      .map((entry) => {
        const glyph = byKey.get(entry.category) ?? categories[categories.length - 1]!;
        return {
          key: entry.uuid,
          icon: glyph.icon,
          iconLabel: glyph.label,
          tone: entry.tone,
          content: (
            <ActivityEntryCard
              title={entry.title}
              meta=""
              tags={[]}
              occurredAt={entry.occurred_at}
              text={entry.text}
            />
          ),
        };
      });
  }, [feed.entries, filter, categories]);

  return (
    <ActivityFeedSection
      // Only one chip (All) → nothing to filter by.
      filters={filterable && filters.length > 1 ? filters : undefined}
      filter={filter}
      onFilterChange={setSelected}
      isLoading={feed.isLoading}
      emptyText={
        feed.isError
          ? "Could not load the activity."
          : items.length === 0
            ? "No activity yet."
            : null
      }
      hasMore={feed.hasMore}
      isLoadingMore={feed.isLoadingMore}
      onLoadMore={feed.loadMore}
      className={className}
    >
      <ActivityFeedList items={items} />
    </ActivityFeedSection>
  );
}
