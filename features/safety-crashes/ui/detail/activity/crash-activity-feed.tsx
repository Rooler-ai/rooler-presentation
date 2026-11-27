"use client";

import { useMemo, useState } from "react";

import type { CrashActivityEntry } from "@/shared/api/generated/models";
import {
  ActivityEntryCard,
  ActivityFeedList,
  ActivityFeedSection,
  type ActivityFeedItem,
  type ActivityFeedTone,
} from "@/shared/ui/activity-feed";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  IconBell,
  IconBuilding07,
  IconClipboard,
  IconEdit02,
  IconFile06,
  IconShield02,
} from "@/shared/ui/icons";

import { useCrashActivityQuery } from "../../../hooks/use-crash-queries";
import {
  crashActivityCategory,
  crashActivityFilters,
  crashActivityUtc,
  filterCrashActivity,
  type CrashActivityCategory,
  type CrashActivityFilter,
} from "../../../lib/crash-activity";

const GLYPHS: Record<CrashActivityCategory, ActivityFeedItem["icon"]> = {
  paging: IconBell,
  tests: IconClipboard,
  files: IconFile06,
  matters: IconShield02,
  fmcsa: IconBuilding07,
  updates: IconEdit02,
};

/** The glyph's colour: green once someone answered, orange when it still needs someone. */
const toneOf = (action: string): ActivityFeedTone => {
  if (action === "page_escalated" || action === "test_not_done") return "attention";
  if (action === "page_acknowledged" || action === "test_recorded") return "done";
  return "neutral";
};

const toItem = (entry: CrashActivityEntry): ActivityFeedItem => {
  const category = crashActivityCategory(entry.action);
  return {
    key: entry.key,
    icon: GLYPHS[category.key],
    iconLabel: category.label,
    tone: toneOf(entry.action),
    content: (
      <ActivityEntryCard
        title={entry.title}
        // Every entry has an author: the person, or "Rooler" for what it did on its own.
        meta={entry.author.name}
        tags={[]}
        occurredAt={crashActivityUtc(entry.at) ?? ""}
        text={entry.body?.trim() ?? ""}
      />
    ),
  };
};

/**
 * The crash's Activity tab (main column): `GET /crashes/{uuid}/activity`
 * (handoff 39) in the claim / inspection Activity design — newest first,
 * each entry's readable title, its author and its time in the viewer's zone
 * (the API's times are UTC), then the body. Filter chips: the crash, from the
 * claims and review, with documents. No Add activity and no AI summary: the
 * backend has no crash activity write route or summary yet.
 */
export function CrashActivityFeed({ crashUuid }: { crashUuid: string }) {
  const { data: entries, isPending, isError, refetch } = useCrashActivityQuery(crashUuid);
  const [filter, setFilter] = useState<CrashActivityFilter>("all");

  const filters = useMemo(() => crashActivityFilters(entries ?? []), [entries]);
  // A chip that emptied (after a refetch) falls back to All.
  const active = filters.some((f) => f.value === filter) ? filter : "all";
  const items = useMemo(
    () => filterCrashActivity(entries ?? [], active).map(toItem),
    [entries, active],
  );

  if (isError) {
    return (
      <div className="bg-surface p-3 xl:min-h-full">
        <CompactErrorFallback
          message="Couldn’t load the crash’s activity."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <ActivityFeedSection
      filters={filters.length > 1 ? filters : undefined}
      filter={active}
      onFilterChange={setFilter}
      isLoading={isPending}
      emptyText={items.length === 0 ? "Nothing has happened on this crash yet." : null}
      className="xl:min-h-full"
    >
      <ActivityFeedList items={items} />
    </ActivityFeedSection>
  );
}
