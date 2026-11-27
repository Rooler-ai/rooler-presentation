"use client";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";

import { hrFeedbackApi } from "../api/requests";
import { hrFeedbackKeys } from "../api/query-keys";

export interface FeedbackQueryParams {
  search?: string;
  filters?: string;
  sort?: string;
}

const PAGE_LIMIT = 50;

export function useInfiniteFeedbackQuery(params: FeedbackQueryParams = {}) {
  const scopeKey = useScopeKey();

  return useInfiniteListQuery({
    queryKey: hrFeedbackKeys.list(scopeKey, params),
    queryFn: (page) =>
      hrFeedbackApi.list({
        search: params.search || undefined,
        filters: params.filters || undefined,
        sort: params.sort || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    enabled: Boolean(scopeKey),
  });
}
