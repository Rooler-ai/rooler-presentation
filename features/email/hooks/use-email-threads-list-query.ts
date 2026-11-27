"use client";

import { useEffect, useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import { useEmailThreadsStore, type EmailThreadState } from "@/entities/email";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { emailKeys } from "../api/query-keys";
import { emailThreadsClient } from "../lib/email-threads-client";
import { FIRST_EMAIL_PAGE, nextEmailThreadsPageParam } from "../lib/thread-paging";
import {
  buildEmailThreadFilters,
  isDefaultEmailFilterState,
  type EmailThreadFilterState,
} from "../model/thread-filters";
import type { EmailThread } from "../model/thread-types";

const PAGE_SIZE = 20;

function serializeThreadFilterKey(filters: EmailThreadFilterState): string {
  return JSON.stringify({
    folder: filters.folder,
    unread: filters.unread,
    dateAfter: filters.dateAfter?.toISOString() ?? null,
    dateBefore: filters.dateBefore?.toISOString() ?? null,
    subject: filters.subject,
  });
}

type ThreadsPage = Awaited<ReturnType<typeof emailThreadsClient.listThreads>>;

const pageThreads = (page: ThreadsPage): EmailThread[] => page.threads;

/**
 * The email tab's thread list, one cursor page at a time.
 *
 * This used to be a single `useQuery` for the first 20 threads that received
 * `next_cursor` and threw it away — which is why the tab's list simply ended
 * at 20 while the chat widget's copy of the same list scrolled on. Both now
 * page the same way: `filter[page_token]` from the previous response, with the
 * chat widget's exhaustion rule (`nextEmailThreadsPageParam`).
 *
 * **The store is written through, never read from, here.** On the default
 * view the first page REPLACES the grant's cached threads (`setThreads`, as
 * before) and every later page is `addThread`-ed on top — the same two calls
 * the chat widget makes — so the rest of the email UI that reads a thread by
 * id from the store (`getThread`, `markThreadAsRead`) still finds every row
 * this list shows. The old "skip the network when the store already has 20"
 * shortcut is gone: with paging it would have disabled the very query that
 * fetches page two. TanStack's own cache covers the instant-reopen case it
 * existed for.
 *
 * `writeThrough: false` keeps the store untouched for a caller that fills it
 * itself (the chat panel's Email tab lists the plain inbox through the store
 * and only comes here for a search or a filter) — otherwise a page this hook
 * merely finds in TanStack's cache would replace that caller's list.
 */
export function useEmailThreadsListQuery(opts: {
  grantUuid: string;
  debouncedSearch: string;
  filters: EmailThreadFilterState;
  enabled?: boolean;
  writeThrough?: boolean;
}) {
  const { grantUuid, debouncedSearch, filters, enabled = true, writeThrough = true } = opts;
  const canReadEmail = useCan(PERMISSIONS.EMAIL_READ);
  const setStoreThreads = useEmailThreadsStore((s) => s.setThreads);
  const addStoreThread = useEmailThreadsStore((s) => s.addThread);

  const isDefaultView = !debouncedSearch.trim() && isDefaultEmailFilterState(filters);

  const filtersKey = useMemo(() => serializeThreadFilterKey(filters), [filters]);
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey: emailKeys.threadsList(scopeKey, grantUuid, debouncedSearch, filtersKey),
    enabled: enabled && Boolean(scopeKey) && canReadEmail && Boolean(grantUuid),
    initialPageParam: FIRST_EMAIL_PAGE,
    queryFn: ({ pageParam }) =>
      emailThreadsClient.listThreads({
        grant_uuid: grantUuid,
        limit: PAGE_SIZE,
        filter: {
          ...buildEmailThreadFilters(filters),
          ...(debouncedSearch.trim() ? { search_query_native: debouncedSearch.trim() } : {}),
          ...(pageParam ? { page_token: pageParam } : {}),
        },
      }),
    getNextPageParam: (lastPage, _pages, lastPageParam) =>
      nextEmailThreadsPageParam(lastPage, lastPageParam),
  });

  const threads = useFlattenInfinitePages(query.data?.pages, pageThreads);

  /* Write-through to the store, default view only — a filtered or searched
     list is a different subset and must not replace the grant's cache. Page 0
     replaces, later pages append: `setThreads` clears the grant first, so
     calling it per page would wipe the pages already loaded. */
  const pages = query.data?.pages;
  const pageParams = query.data?.pageParams;
  useEffect(() => {
    if (!writeThrough || !isDefaultView || !pages?.length) return;
    const stamp = (t: EmailThread): EmailThreadState =>
      ({ ...t, grant_uuid: grantUuid, grant_id: grantUuid }) as EmailThreadState;
    const [first, ...rest] = pages;
    /* The store's cursor is where the sidebar would continue from, so it has
       to point past every page held here — the last page's, by the same
       exhaustion rule the query itself pages with. */
    const lastPage = pages[pages.length - 1]!;
    const lastParam = pageParams?.[pageParams.length - 1] as string | undefined;
    setStoreThreads(
      first!.threads.map(stamp),
      grantUuid,
      nextEmailThreadsPageParam(lastPage, lastParam),
    );
    for (const page of rest) {
      for (const thread of page.threads) addStoreThread(stamp(thread));
    }
  }, [pages, pageParams, writeThrough, isDefaultView, grantUuid, setStoreThreads, addStoreThread]);

  return {
    threads,
    isLoading: query.isPending,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
    fetchNextPage: query.fetchNextPage,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
  };
}
