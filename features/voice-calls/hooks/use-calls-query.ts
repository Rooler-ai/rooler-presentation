"use client";

import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { isVoiceCallActive } from "@/entities/voice-assistant";
import type { VoiceAiListCallsParams } from "@/shared/api/generated/models";

import { voiceCallsApi } from "../api/requests";
import { voiceCallsKeys } from "../api/query-keys";
import { mapApiCallToRow } from "../model/call-row";

/** Backend caps `limit` at 100; a smaller page keeps the first paint fast. */
const DEFAULT_PAGE_LIMIT = 50;

export interface CallsQueryParams {
  search?: string;
  /** Unified `filters` param — already-serialized JSON string. */
  filters?: string;
  /** Unified `sort` param, e.g. `started_at:desc`. */
  sort?: string;
  limit?: number;
  /** Pin the list to one batch's child calls (`/voice/batches/{uuid}/call-logs`). */
  batchUuid?: string;
}

/**
 * Server-paged, account-wide list of calls (`GET /voice/calls`, unified
 * `{items, meta}` envelope since BAC-367). Pages chain via `meta.has_next`;
 * rows are flattened into `CallRow` for the Calls board. Same shape as
 * `useAssistantCallsQuery`, minus the assistant scope. With `batchUuid` the
 * same query is pinned to that batch's call log — identical envelope, so the
 * board, its filters and sort carry over untouched.
 */
export function useCallsQuery(params: CallsQueryParams = {}) {
  const scopeKey = useScopeKey();
  const {
    search,
    filters,
    sort = "started_at:desc,created_at:desc",
    limit = DEFAULT_PAGE_LIMIT,
    batchUuid,
  } = params;

  const keyParams = { search: search ?? "", filters: filters ?? "", sort, limit };

  const query = useInfiniteQuery({
    queryKey: batchUuid
      ? voiceCallsKeys.batchCalls(scopeKey, batchUuid, keyParams)
      : voiceCallsKeys.list(scopeKey, keyParams),
    queryFn: ({ pageParam }) => {
      const apiParams: VoiceAiListCallsParams = {
        page: pageParam,
        limit,
        search: search || undefined,
        filters: filters || undefined,
        sort: sort || undefined,
      };
      return batchUuid
        ? voiceCallsApi.listForBatch(batchUuid, apiParams)
        : voiceCallsApi.list(apiParams);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined),
    enabled: Boolean(scopeKey),
    // Poll while any loaded call is still in flight; back off once settled.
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
