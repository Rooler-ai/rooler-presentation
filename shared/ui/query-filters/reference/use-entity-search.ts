"use client";

import { useMemo } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MeOrgContextResponse } from "@/shared/api/generated/models";
import { useAuthMeCache } from "@/shared/auth/auth-me-cache";
import { useScopeKey, useSelectedCompanyUuids, type ScopeKey } from "@/shared/tenancy";
import {
  resolveEntities,
  resolveLocalCompanies,
  searchEntities,
  searchLocalCompanies,
  type ReferenceOption,
} from "./reference-source";
import { isCompanyRef } from "../model/company-reference";
import type { RefConfig, ScopedRefConfig } from "../model/types";

/** The accessible companies of the auth-me cache — the options of a company field. */
const useMeCompanies = () => useAuthMeCache<Pick<MeOrgContextResponse, "companies">>()?.companies;

/**
 * Async search over a reference field's related entity, a page at a time.
 * `query` should already be debounced by the caller. Keeps the previous list
 * while typing so it doesn't flicker, surfaces `isError` for a graceful
 * "failed to load" state, and hands the panel `loadMore` + `hasMore` so a
 * list longer than one page keeps coming as the user scrolls. Scoped: the
 * rows are the selected companies'. A company field (`isCompanyRef`) lists the
 * selected (else accessible) companies locally — no request, one page.
 */
export function useEntitySearch(ref: RefConfig | undefined, query: string) {
  const scopeKey = useScopeKey();
  const local = isCompanyRef(ref);
  const companies = useMeCompanies();
  // Only the selection's companies — the filter narrows inside `?company=`.
  // Chip labels (`resolveLocalCompanies`) still read the full list.
  const selected = useSelectedCompanyUuids();
  const localOptions = useMemo(
    () => (local ? searchLocalCompanies(companies, query, undefined, selected) : null),
    [local, companies, query, selected],
  );
  const result = useInfiniteQuery({
    queryKey: [
      "query-filter-ref-search",
      scopeKey,
      ref?.entity,
      ref?.search_endpoint,
      (ref as ScopedRefConfig | undefined)?.params ?? null,
      query,
    ],
    queryFn: ({ pageParam }) => searchEntities(ref!, query, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => (lastPage.hasNext ? pages.length + 1 : undefined),
    enabled: Boolean(scopeKey) && Boolean(ref) && !local,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
  const options = useMemo(
    () => result.data?.pages.flatMap((page) => page.options) ?? [],
    [result.data],
  );
  const noMore = () => undefined;
  if (localOptions) {
    return {
      options: localOptions,
      isLoading: false,
      isError: false,
      hasMore: false,
      isLoadingMore: false,
      loadMore: noMore,
    };
  }
  return {
    options,
    /** The first page is on its way (typing shows the previous list meanwhile). */
    isLoading: result.isFetching && !result.isFetchingNextPage,
    isError: result.isError,
    hasMore: Boolean(result.hasNextPage),
    isLoadingMore: result.isFetchingNextPage,
    loadMore: () => {
      if (result.hasNextPage && !result.isFetchingNextPage) void result.fetchNextPage();
    },
  };
}

/** Cache key for a single resolved entity label — shared by lookup and seeding. */
function labelKey(scopeKey: ScopeKey, entity: string | undefined, id: string) {
  return ["query-filter-ref-label", scopeKey, entity, id] as const;
}

/**
 * Resolve selected uuids → labels for chips.
 *
 * Ids whose label was just picked from the list are seeded into the cache (see
 * `useSeedEntityLabel`) and render instantly with no request. The rest (e.g. a
 * filter restored from a shared URL) are resolved in ONE batched request.
 *
 * `labelOf` returns `undefined` while a label is still unknown — the caller shows
 * a loading placeholder instead of the raw uuid, never the bare id mid-flight.
 * A company field resolves from the auth-me cache — a shared URL's chip
 * included — with no request.
 */
export function useEntityLabels(ref: RefConfig | undefined, ids: string[]) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const local = isCompanyRef(ref);
  const companies = useMeCompanies();

  // Seeded labels resolve synchronously from the per-id cache — no request.
  const seeded = new Map<string, string>();
  const missing: string[] = [];
  for (const id of ids) {
    const hit = ref
      ? queryClient.getQueryData<ReferenceOption>(labelKey(scopeKey, ref.entity, id))
      : undefined;
    if (hit) seeded.set(id, hit.label);
    else missing.push(id);
  }

  const sortedKey = missing.slice().sort().join(",");
  const result = useQuery({
    queryKey: [
      "query-filter-ref-resolve",
      scopeKey,
      ref?.entity,
      (ref as ScopedRefConfig | undefined)?.params ?? null,
      sortedKey,
    ],
    queryFn: () => resolveEntities(ref!, missing),
    enabled: Boolean(scopeKey) && Boolean(ref) && missing.length > 0 && !local,
    staleTime: 5 * 60_000,
  });

  const map = new Map(seeded);
  const resolved = local ? resolveLocalCompanies(companies, missing) : (result.data ?? []);
  for (const option of resolved) map.set(option.value, option.label);

  return {
    labelOf: (id: string): string | undefined => map.get(id),
    isLoading: !local && missing.length > 0 && result.isFetching,
  };
}

/**
 * Returns a function to pre-fill a label into the cache when the user picks it
 * from the search list — so its chip never flickers through the uuid.
 */
export function useSeedEntityLabel(ref: RefConfig | undefined) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (option: ReferenceOption) => {
    if (!ref) return;
    queryClient.setQueryData(labelKey(scopeKey, ref.entity, option.value), option);
  };
}

export type { ReferenceOption };
