"use client";

import { TagBadge } from "./tag-badge";

/** The tag shape a list row carries — `TagSummary` on every tagged board. */
export interface TagBadgeListItem {
  uuid: string;
  name: string;
  color?: string | null;
  description?: string | null;
}

/**
 * Tags as they render inside a table cell — the same badge the detail views and
 * the AR picker use, on one truncating row. Shared by every tagged board
 * (loads, trailers, drivers) so the chip width and the empty dash never drift.
 */
export function TagBadgeList({ tags }: { tags: TagBadgeListItem[] }) {
  if (!tags.length) return <span className="text-sm text-muted-foreground">—</span>;

  return (
    <div className="flex min-w-0 items-center gap-1">
      {tags.map((tag) => (
        <TagBadge
          key={tag.uuid}
          name={tag.name}
          color={tag.color}
          description={tag.description}
          className="max-w-[8rem] shrink-0"
        />
      ))}
    </div>
  );
}
