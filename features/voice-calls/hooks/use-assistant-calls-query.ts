"use client";

import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { isVoiceCallActive } from "@/entities/voice-assistant";
import type { VoiceAiListAssistantCallsParams } from "@/shared/api/generated/models";

import { voiceCallsApi } from "../api/requests";
import { voiceCallsKeys } from "../api/query-keys";
import { mapApiCallToRow } from "../model/call-row";

/** Backend caps `limit` at 100; a smaller page keeps the first paint fast. */
const DEFAULT_PAGE_LIMIT = 50;

export interface AssistantCallsQueryParams {
  search?: string;
  /** Unified `filters` param — already-serialized JSON string. */
  filters?: string;
  /** Unified `sort` param, e.g. `created_at:desc`. */
  sort?: string;
  limit?: number;
}

/**
 * Server-paged list of one assistant's calls (`GET /voice/assistants/{uuid}/calls`,
 * unified `{items, meta}` envelope). Pages chain via `meta.has_next` and rows are
 * flattened into the same `CallRow` shape the account-wide Calls board renders.
 */
export function useAssistantCallsQuery(
  assistantUuid: string,
  params: AssistantCallsQueryParams = {},
) {
  const scopeKey = useScopeKey();
  const { search, filters, sort, limit = DEFAULT_PAGE_LIMIT } = params;

  const query = useInfiniteQuery({
    queryKey: voiceCallsKeys.assistantCalls(scopeKey, assistantUuid, {
      search: search ?? "",
      filters: filters ?? "",
      sort: sort ?? "",
      limit,
    }),
    queryFn: ({ pageParam }) => {
      const apiParams: VoiceAiListAssistantCallsParams = {
        page: pageParam,
        limit,
        search: search || undefined,
        filters: filters || undefined,
        sort: sort || undefined,
      };
      return voiceCallsApi.listForAssistant(assistantUuid, apiParams);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined),
    enabled: Boolean(scopeKey) && Boolean(assistantUuid),
    // Poll while any loaded call is still in flight; back off once settled
    // (mirrors `useCallsQuery` on the account-wide board).
    refetchInterval: (q) => {
      const pages = q.state.data?.pages;
      if (!pages) return false;
      const anyActive = pages.some((page) => (page.items ?? []).some(isVoiceCallActive));
      return anyActive ? 4000 : false;
    },
  });

  const rows = useMemo(
    () => (query.data?.pages ?? []).flatMap((page) => page.items ?? []).map(mapApiCallToRow),
    [query.data],
  );

  const lastMeta = query.data?.pages.at(-1)?.meta;

  return { ...query, rows, total: lastMeta?.total ?? rows.length };
}
