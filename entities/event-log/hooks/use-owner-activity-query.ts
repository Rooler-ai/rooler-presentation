"use client";

import { useMemo } from "react";
import { useInfiniteQuery, type QueryKey } from "@tanstack/react-query";

import { eventLogsGetEventLogs } from "@/shared/api/generated/event-logs/event-logs";
import { useScopeKey } from "@/shared/tenancy";

import {
  eventLogToActivityEntry,
  type OwnerActivityCategory,
  type OwnerActivityEntry,
} from "../model/owner-activity";

/** One "Load more" step. */
const PAGE_LIMIT = 25;

/**
 * A record's event log (`GET /core/event-logs`), newest first, a page at a
 * time, mapped onto Activity cards with the page's categories. `queryKey` is
 * the caller's — under its own slice's root, so every write that refreshes
 * the record refreshes this too (no realtime channel publishes event-log
 * rows). No permission gate: the log reads as its record does.
 */
export function useOwnerActivityQuery<K extends string>({
  ownerType,
  ownerUuid,
  queryKey,
  categories,
}: {
  /** The notes / event-log vocabulary ("trucks", "inspections"). */
  ownerType: string;
  ownerUuid: string | undefined;
  queryKey: QueryKey;
  categories: readonly OwnerActivityCategory<K>[];
}) {
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) =>
      eventLogsGetEventLogs({
        owner_type: ownerType,
        owner_uuid: ownerUuid ?? "",
        page: pageParam,
        limit: PAGE_LIMIT,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.pages ? lastPage.page + 1 : undefined,
    enabled: Boolean(scopeKey) && Boolean(ownerUuid),
  });

  const entries = useMemo<OwnerActivityEntry<K>[]>(
    () =>
      query.data?.pages.flatMap((page) =>
        page.items.map((log) => eventLogToActivityEntry(log, categories)),
      ) ?? [],
    [query.data, categories],
  );

  return {
    entries,
    isLoading: query.isLoading,
    isError: query.isError,
    hasMore: Boolean(query.hasNextPage),
    isLoadingMore: query.isFetchingNextPage,
    loadMore: () => void query.fetchNextPage(),
  };
}
