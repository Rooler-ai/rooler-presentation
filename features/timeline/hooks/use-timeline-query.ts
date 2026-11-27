import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { EventLogRead as EventLog } from "@/shared/api/generated/models";

import { timelineApi } from "../api/timeline";
import { timelineKeys } from "../api/query-keys";

export interface UseTimelineQueryParams {
  ownerUuid: string;
  ownerType: string;
  limit?: number;
}

export interface TimelineData {
  items: EventLog[];
  total: number;
}

export function useInfiniteTimelineQuery(params: UseTimelineQueryParams) {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 25;

  const query = useInfiniteQuery({
    queryKey: timelineKeys.infinite(scopeKey, params.ownerType, params.ownerUuid, limit),
    queryFn: ({ pageParam }) =>
      timelineApi.list({
        owner_uuid: params.ownerUuid,
        owner_type: params.ownerType,
        page: pageParam as number,
        limit,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.pages ? lastPage.page + 1 : undefined,
    enabled: Boolean(scopeKey) && Boolean(params.ownerUuid),
  });

  const data = useMemo<TimelineData | undefined>(() => {
    const pages = query.data?.pages;
    if (!pages?.length) return undefined;

    const items = pages.flatMap((p) => p.items);
    const last = pages[pages.length - 1]!;
    return { items, total: last.total };
  }, [query.data]);

  return { ...query, data };
}
