"use client";

import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { VoiceAiCallSchedulesListCallSchedulesParams } from "@/shared/api/generated/models";

import { voiceSchedulesApi } from "../api/requests";
import { voiceSchedulesKeys } from "../api/query-keys";
import { mapApiScheduleToRow } from "../model/schedule-row";

const DEFAULT_PAGE_LIMIT = 50;

export interface SchedulesQueryParams {
  search?: string;
  filters?: string;
  sort?: string;
  limit?: number;
}

/** Server-paged list of call schedules (unified envelope), flattened to `ScheduleRow`. */
export function useSchedulesQuery(params: SchedulesQueryParams = {}) {
  const scopeKey = useScopeKey();
  const { search, filters, sort, limit = DEFAULT_PAGE_LIMIT } = params;

  const query = useInfiniteQuery({
    queryKey: voiceSchedulesKeys.list(scopeKey, {
      search: search ?? "",
      filters: filters ?? "",
      sort: sort ?? "",
      limit,
    }),
    queryFn: ({ pageParam }) => {
      const apiParams: VoiceAiCallSchedulesListCallSchedulesParams = {
        page: pageParam,
        limit,
        search: search || undefined,
        filters: filters || undefined,
        sort: sort || undefined,
      };
      return voiceSchedulesApi.list(apiParams);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined),
    enabled: Boolean(scopeKey),
  });

  const rows = useMemo(
    () => (query.data?.pages ?? []).flatMap((page) => page.items ?? []).map(mapApiScheduleToRow),
    [query.data],
  );

  return { ...query, rows, total: query.data?.pages.at(-1)?.meta.total ?? rows.length };
}
