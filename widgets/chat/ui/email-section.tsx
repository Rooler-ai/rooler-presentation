"use client";

import * as React from "react";
import { EmailThreadRow } from "./email-thread-row";
import { cn } from "@/shared/lib/cn";
import { getApiErrorMessage, httpStatusOf, logger } from "@/shared/lib";
import { useDebouncedValue } from "@/shared/hooks";
import { InfiniteScrollSentinel, showApiErrorToast } from "@/shared/ui";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { ScrollArea } from "@/shared/ui/components/scroll-area";
import { IconFilterFunnel01, IconSearchLg } from "@/shared/ui/icons";

import { MessagingView } from "./messaging-view";
import {
  EmailThreadFilter,
  buildEmailThreadFilters,
  defaultEmailFilterState,
  isDefaultEmailFilterState,
  useEmailThreadsListQuery,
  type EmailThreadFilterState,
} from "@/features/email";

// Stores and hooks
import { isGrantStale, useEmailGrantsQuery, type EmailThreadState } from "@/entities/email";
import {
  useEmailThreadsStore,
  selectActiveThreads,
  selectIsSearchMode,
  selectNextCursor,
} from "@/entities/email/model/stores/email-threads.store";
import { emailThreadsClient } from "@/features/email/lib/email-threads-client";

import type { EmailThread } from "@/features/email/model/thread-types";

import { Mail, ArrowLeft, X } from "lucide-react";

import { useChatSidebar } from "./chat-sidebar";
import { EmailConnect } from "@/features/email";

// ============================================================================
// EMAIL SECTION
// ============================================================================

/**
 * How often the open list asks the server for its newest page. The list is
 * meant to move on `message_created` from the notifications channel, but the
 * backend does not publish it today (verified 2026-09-07 by listening on the
 * channel directly while a mail landed — the thread changed server-side,
 * nothing was published). Drop this once it does.
 */
const EMAIL_LIST_REFRESH_MS = 15_000;

export interface EmailSectionProps {
  selectedThreadId: string | null;
  selectedGrantUuid: string | undefined;
  onSelectThread: (thread: EmailThread) => void;
  onSelectGrant: (uuid: string | null) => void;
  onBack: () => void;
  className?: string;
}

export function EmailSection({
  selectedThreadId,
  selectedGrantUuid,
  onSelectThread,
  onSelectGrant,
  onBack,
  className,
}: EmailSectionProps) {
  // The cached inbox below is always the plain list; search and filters are
  // a separate, server-side view (see `isFilteredView`).
  const emailFilters: EmailThreadFilterState = defaultEmailFilterState;
  const [isLoadingEmail, setIsLoadingEmail] = React.useState(false);
  // A failed list fetch keeps whatever the store already holds and says so
  // inline instead of overwriting the list with [] (F092). `reloadTick` is
  // the Retry button's way to re-run the gated fetch effect.
  const [emailListError, setEmailListError] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  // Get sidebar open state - only auto-select grant when sidebar is open
  const { open: sidebarOpen } = useChatSidebar();
  const [isLoadingMoreEmail, setIsLoadingMoreEmail] = React.useState(false);
  const loadingMoreRef = React.useRef(false);

  // Infinite scroll sentinel. Held as state, not a ref, so the observer below
  // attaches on the render the node actually mounts in (it only mounts once a
  // cursor exists, which is after the observer effect's first run).
  const [loadMoreTrigger, setLoadMoreTrigger] = React.useState<HTMLDivElement | null>(null);

  // Connected accounts. This section asks for them itself rather than reading
  // the bootstrap's cache: that read never fetches, so before the bootstrap
  // landed, after it failed, or once the idle cache entry was garbage-
  // collected, the list read as empty and a connected account got the
  // connect screen.
  const grantsQuery = useEmailGrantsQuery();
  const grants = React.useMemo(() => grantsQuery.data ?? [], [grantsQuery.data]);
  const activeEmailThreads = useEmailThreadsStore(selectActiveThreads);
  const setThreadsInStore = useEmailThreadsStore((state) => state.setThreads);
  const addThreadToStore = useEmailThreadsStore((state) => state.addThread);
  const lastFetchedEmail = useEmailThreadsStore((state) => state.lastFetched);
  // The cursor is per grant and lives in the store, so it survives this
  // section unmounting (compose screen, mobile sheet). Held in component state
  // it was lost on remount while `lastFetched` still suppressed the refetch —
  // the list then had no cursor at all and infinite scroll silently died.
  const emailNextCursor = useEmailThreadsStore(selectNextCursor(selectedGrantUuid));
  const setEmailNextCursor = useEmailThreadsStore((state) => state.setNextCursor);
  const cachedEmailThreads = useEmailThreadsStore((state) => state.threads);

  const emailThreadsCount = React.useMemo(() => {
    if (!selectedGrantUuid) return 0;
    return Array.from(cachedEmailThreads.values()).filter((t) => t.grant_uuid === selectedGrantUuid)
      .length;
  }, [cachedEmailThreads, selectedGrantUuid]);

  const allEmailThreads = React.useMemo(() => {
    return Array.from(activeEmailThreads.values());
  }, [activeEmailThreads]);

  /* Search-filter row (Figma 2882:67907). A query or any non-default filter
     turns the list into a server-side view fetched through the feature's
     paged hook; the plain inbox keeps its store-backed pages. The results
     are mirrored into the store's search mode — the same mode the Telegram
     tab's dialogs use — so the rows' own actions (mark read, delete and its
     rollback) keep working on what is on screen. */
  const [searchQuery, setSearchQuery] = React.useState("");
  const debouncedSearch = useDebouncedValue(searchQuery.trim(), 300);
  const [filters, setFilters] = React.useState<EmailThreadFilterState>(defaultEmailFilterState);
  const isFilteredView = Boolean(debouncedSearch) || !isDefaultEmailFilterState(filters);

  const filtered = useEmailThreadsListQuery({
    grantUuid: selectedGrantUuid ?? "",
    debouncedSearch,
    filters,
    enabled: isFilteredView && Boolean(selectedGrantUuid) && sidebarOpen,
    // This section fills the store itself; a cached default page found by
    // the hook must not replace the inbox it manages below.
    writeThrough: false,
  });
  const setSearchResults = useEmailThreadsStore((state) => state.setSearchResults);
  const clearSearch = useEmailThreadsStore((state) => state.clearSearch);
  const isSearchMode = useEmailThreadsStore(selectIsSearchMode);
  const searchResults = useEmailThreadsStore((state) => state.searchResults);
  const syncedThreadsRef = React.useRef<EmailThread[] | null>(null);

  React.useEffect(() => {
    if (!isFilteredView || !selectedGrantUuid) {
      syncedThreadsRef.current = null;
      clearSearch();
      return;
    }
    // Nothing to mirror until the first page lands; an empty page is a
    // real (empty) result and enters search mode like any other.
    if (filtered.isLoading) return;
    /* A cache refresh elsewhere (`setThreads`) leaves search mode; while this
       view is still filtered that just means the mirror has to be written
       again, which the `isSearchMode` dependency does. */
    if (isSearchMode && syncedThreadsRef.current === filtered.threads) return;
    syncedThreadsRef.current = filtered.threads;
    setSearchResults(
      filtered.threads.map(
        (thread): EmailThreadState => ({ ...thread, grant_uuid: selectedGrantUuid }),
      ),
    );
  }, [
    isFilteredView,
    selectedGrantUuid,
    filtered.threads,
    filtered.isLoading,
    isSearchMode,
    setSearchResults,
    clearSearch,
  ]);

  // The panel closing ends the search; the store must not stay in search
  // mode for the other readers of the list (badge counts, the live board).
  React.useEffect(() => {
    if (sidebarOpen) return;
    setSearchQuery("");
    setFilters(defaultEmailFilterState);
  }, [sidebarOpen]);
  React.useEffect(() => () => clearSearch(), [clearSearch]);

  const searchRows = React.useMemo(() => {
    if (!isFilteredView || !selectedGrantUuid) return [];
    // Server order (relevance for a search), narrowed to the open account.
    return Array.from(searchResults.values()).filter(
      (thread) => thread.grant_uuid === selectedGrantUuid,
    );
  }, [isFilteredView, selectedGrantUuid, searchResults]);
  const { fetchNextPage: fetchNextSearchPage } = filtered;
  const loadMoreSearchRows = React.useCallback(
    () => void fetchNextSearchPage(),
    [fetchNextSearchPage],
  );
  /* The list scrolls inside the ScrollArea's viewport, so that — not the
     document — is the sentinel's root; clipped by the panel it would never
     intersect the viewport. */
  const [listEl, setListEl] = React.useState<HTMLDivElement | null>(null);
  const scrollRoot = listEl?.closest<HTMLElement>("[data-slot='scroll-area-viewport']") ?? null;

  const filteredEmailThreads = React.useMemo(() => {
    if (!selectedGrantUuid) return [];
    return allEmailThreads
      .filter((thread) => thread.grant_uuid === selectedGrantUuid)
      .sort((a, b) => {
        const dateA = new Date(
          a.latest_message_received_date || a.latest_message_sent_date || 0,
        ).getTime();
        const dateB = new Date(
          b.latest_message_received_date || b.latest_message_sent_date || 0,
        ).getTime();
        return dateB - dateA;
      });
  }, [allEmailThreads, selectedGrantUuid]);

  // Auto-select first grant if none selected AND sidebar is open
  // This prevents grant_uuid from being added to URL when sidebar is closed
  React.useEffect(() => {
    if (!selectedGrantUuid && sidebarOpen) {
      const activeGrant = grants.find((g) => !isGrantStale(g));
      if (activeGrant) onSelectGrant(activeGrant.uuid);
    }
  }, [selectedGrantUuid, grants, onSelectGrant, sidebarOpen]);

  // Load email threads - only when sidebar is open
  React.useEffect(() => {
    const fetchEmailThreads = async () => {
      if (!selectedGrantUuid || !sidebarOpen) return;

      const lastFetchedTimestamp = lastFetchedEmail[selectedGrantUuid];
      const shouldLoad = !lastFetchedTimestamp;

      if (!shouldLoad) return;

      setIsLoadingEmail(true);
      setEmailListError(null);
      try {
        const response = await emailThreadsClient.listThreads({
          grant_uuid: selectedGrantUuid,
          limit: 20,
          filter: buildEmailThreadFilters(emailFilters),
        });

        const storeThreads = response.threads.map((thread) => ({
          ...thread,
          grant_uuid: selectedGrantUuid,
        }));

        setThreadsInStore(storeThreads, selectedGrantUuid, response.next_cursor ?? undefined);
      } catch (error) {
        // Reported by the interceptor. Previous rows stay; the gate
        // (`lastFetched`) is left unset so the next trigger retries.
        setEmailListError(getApiErrorMessage(error, "Could not load email threads."));
      } finally {
        setIsLoadingEmail(false);
      }
    };

    fetchEmailThreads();
  }, [
    selectedGrantUuid,
    emailThreadsCount,
    lastFetchedEmail,
    emailFilters,
    setThreadsInStore,
    setEmailNextCursor,
    sidebarOpen,
    reloadTick,
  ]);

  /* The newest page, on a timer, upserted over what is loaded. `addThread`
     rather than `setThreads`: the latter clears the grant first and would wipe
     every page the user scrolled to. New threads sort to the top on their
     date; an existing row picks up its unread flag and snippet. Only while the
     panel is open and the tab is visible — a hidden tab asks for nothing. The
     open thread reloads off the same store write (`useEmailThreadMessages`). */
  React.useEffect(() => {
    if (!selectedGrantUuid || !sidebarOpen) return;
    const grantUuid = selectedGrantUuid;

    const refresh = async () => {
      if (document.visibilityState === "hidden") return;
      const response = await emailThreadsClient.listThreads({
        grant_uuid: grantUuid,
        limit: 20,
        filter: buildEmailThreadFilters(emailFilters),
      });
      response.threads.forEach((t) => addThreadToStore({ ...t, grant_uuid: grantUuid }));
    };

    const timer = window.setInterval(() => {
      // HTTP failures are reported by the interceptor; this catch is for the
      // transform, and keeps the timer alive for the next tick.
      void refresh().catch(logger.captureException);
    }, EMAIL_LIST_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [selectedGrantUuid, sidebarOpen, emailFilters, addThreadToStore]);

  // Load more email threads function
  const loadMoreEmailThreads = React.useCallback(async () => {
    // Ref guard, not the state flag: the observer can fire twice before React
    // has re-rendered with `isLoadingMoreEmail` set, which would request the
    // same page twice.
    if (!selectedGrantUuid || !emailNextCursor || loadingMoreRef.current) return;

    loadingMoreRef.current = true;
    setIsLoadingMoreEmail(true);
    try {
      const response = await emailThreadsClient.listThreads({
        grant_uuid: selectedGrantUuid,
        limit: 20,
        filter: { ...buildEmailThreadFilters(emailFilters), page_token: emailNextCursor },
      });
      response.threads.forEach((t) => addThreadToStore({ ...t, grant_uuid: selectedGrantUuid }));
      // An empty page or a cursor the server hands back unchanged means there
      // is nothing after this one; treating either as "more" would keep the
      // sentinel in view and loop the request.
      const nextCursor = response.next_cursor ?? undefined;
      const exhausted = response.threads.length === 0 || nextCursor === emailNextCursor;
      setEmailNextCursor(selectedGrantUuid, exhausted ? undefined : nextCursor);
    } catch (error) {
      // Reported by the interceptor; the sentinel stays so scrolling retries.
      showApiErrorToast(error, "Could not load more email threads.");
    } finally {
      loadingMoreRef.current = false;
      setIsLoadingMoreEmail(false);
    }
  }, [selectedGrantUuid, emailNextCursor, emailFilters, addThreadToStore, setEmailNextCursor]);

  /**
   * Infinite scroll observer for email threads. The root is the ScrollArea's
   * viewport — the list scrolls inside it, and against the document viewport
   * the sentinel is clipped by the panel, so it never reported an
   * intersection. The margin starts the next page a screenful early.
   */
  React.useEffect(() => {
    if (!loadMoreTrigger) return;

    const root = loadMoreTrigger.closest<HTMLElement>("[data-slot='scroll-area-viewport']");

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          loadMoreEmailThreads();
        }
      },
      { root, rootMargin: "300px", threshold: 0 },
    );

    observer.observe(loadMoreTrigger);

    return () => {
      observer.disconnect();
    };
  }, [loadMoreTrigger, loadMoreEmailThreads]);

  // Either list may hold the open thread: a search reaches past the cached
  // pages, and a cache refresh can leave search mode while it is open.
  const selectedThread = useEmailThreadsStore((state) =>
    selectedThreadId
      ? (state.threads.get(selectedThreadId) ?? state.searchResults.get(selectedThreadId) ?? null)
      : null,
  );

  // Only a settled, empty list means no account is connected — while it is
  // loading or refetching (a stale empty entry is being re-checked), or when
  // it failed, the connect screen would be wrong.
  if (grants.length === 0 && (grantsQuery.isPending || grantsQuery.isFetching)) {
    return (
      <div className={cn("flex h-full items-center justify-center", className)}>
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
      </div>
    );
  }

  // 401/403 are auth/RBAC state (no email permission, sign-out in progress) —
  // never retried, so a Retry screen would be a dead end; they fall through to
  // the connect screen. Only those two: an offline or 5xx failure says nothing
  // about the account, so it keeps the Retry screen.
  const grantsStatus = grantsQuery.isError ? httpStatusOf(grantsQuery.error) : undefined;
  const grantsAuthFailed = grantsStatus === 401 || grantsStatus === 403;

  if (grants.length === 0 && grantsQuery.isError && !grantsAuthFailed) {
    return (
      <div className={cn("flex h-full flex-col p-4", className)}>
        <CompactErrorFallback
          message="Couldn't load your email accounts."
          onRetry={() => void grantsQuery.refetch()}
        />
      </div>
    );
  }

  if (grants.length === 0) {
    return (
      <div className={cn("flex flex-col h-full", className)}>
        <EmailConnect />
      </div>
    );
  }

  // Show messaging view if a thread is selected
  if (selectedThreadId && selectedThread) {
    return (
      <div className={cn("flex flex-col h-full relative", className)}>
        {/* Thread Header — the panel's single topbar while a thread is open
            (same grammar as the Telegram chat header): circle back, centered
            subject, size-matched spacer keeping the title truly centered. */}
        <div className="flex h-[65px] items-center gap-3 border-b border-line px-3 shrink-0 bg-surface">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to threads"
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-card text-label"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex min-w-0 flex-1 items-center justify-center">
            <p className="truncate text-base font-medium text-label">
              {selectedThread.subject || "(No Subject)"}
            </p>
          </div>
          <div className="size-10 shrink-0" aria-hidden />
        </div>

        {/* Messaging View */}
        <div className="flex-1 min-h-0">
          <MessagingView
            threadId={selectedThreadId}
            grantUuid={selectedGrantUuid}
            placeholder="Reply..."
            allowEdit={false}
            allowDelete={false}
            allowReply={true}
            allowSelection={false}
            allowAttachments={true}
          />
        </div>
      </div>
    );
  }

  // Show thread list
  return (
    <div className={cn("flex flex-col h-full relative overflow-hidden", className)}>
      {/* Search-filter (Figma 2882:67907): the Telegram tab's card-toned search
          plus the list filter (folder, read state, dates, subject). */}
      <div className="flex shrink-0 items-center gap-2 px-2 pb-1 pt-3">
        <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface-card px-3">
          <IconSearchLg className="size-5 shrink-0 text-label-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setSearchQuery("")}
            placeholder="Search..."
            aria-label="Search email threads"
            data-chat-rail-search
            className="min-w-0 flex-1 bg-transparent text-sm font-medium text-label outline-none placeholder:text-label-secondary"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="shrink-0 text-label-tertiary hover:text-label"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </label>
        <EmailThreadFilter
          filters={filters}
          onFiltersChange={setFilters}
          grantUuid={selectedGrantUuid}
          renderTrigger={(activeFilterCount) => (
            <button
              type="button"
              aria-label="Filter email threads"
              className="relative flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-card text-label"
            >
              <IconFilterFunnel01 className="size-4" />
              {activeFilterCount > 0 ? (
                <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
          )}
        />
      </div>

      {/* Thread List */}
      <ScrollArea className="min-h-0 flex-1">
        <div ref={setListEl} className="p-2 space-y-1">
          {isFilteredView ? (
            filtered.isLoading || !isSearchMode ? (
              <div className="space-y-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-lg">
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
                      <div className="h-3 w-1/2 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
                    </div>
                    <div className="h-3 w-12 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
                  </div>
                ))}
              </div>
            ) : filtered.error ? (
              // A failed search must not read as "nothing matched".
              <CompactErrorFallback
                message="Couldn't search email threads."
                onRetry={() => void filtered.refetch()}
              />
            ) : searchRows.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-3">
                  <IconSearchLg className="size-6 text-muted-foreground" />
                </div>
                <p className="text-sm text-muted-foreground">No threads match</p>
              </div>
            ) : (
              <>
                {searchRows.map((thread) => (
                  <EmailThreadRow
                    key={thread.id}
                    thread={thread}
                    isSelected={selectedThreadId === thread.id}
                    grantUuid={selectedGrantUuid}
                    onSelect={onSelectThread}
                  />
                ))}
                {filtered.hasNextPage ? (
                  <InfiniteScrollSentinel
                    onVisible={loadMoreSearchRows}
                    disabled={filtered.isFetchingNextPage}
                    resetKey={searchRows.length}
                    root={scrollRoot}
                  />
                ) : null}
                {filtered.isFetchingNextPage ? (
                  <div className="flex items-center justify-center py-2 text-xs text-muted-foreground">
                    Loading more…
                  </div>
                ) : null}
              </>
            )
          ) : (
            <>
              {emailListError && !isLoadingEmail ? (
                <CompactErrorFallback
                  message={emailListError}
                  onRetry={() => setReloadTick((tick) => tick + 1)}
                />
              ) : null}
              {isLoadingEmail ? (
                <div className="space-y-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center gap-3 p-3 rounded-lg">
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
                        <div className="h-3 w-1/2 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
                      </div>
                      <div className="h-3 w-12 rounded bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : filteredEmailThreads.length === 0 ? (
                emailListError ? null : (
                  <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                    <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-3">
                      <Mail className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <p className="text-sm text-muted-foreground">No email threads available</p>
                  </div>
                )
              ) : (
                filteredEmailThreads.map((thread) => (
                  <EmailThreadRow
                    key={thread.id}
                    thread={thread}
                    isSelected={selectedThreadId === thread.id}
                    grantUuid={selectedGrantUuid}
                    onSelect={onSelectThread}
                  />
                ))
              )}

              {/* Infinite scroll trigger */}
              {!isLoadingEmail && emailNextCursor && (
                <div ref={setLoadMoreTrigger} className="flex justify-center py-4">
                  {isLoadingMoreEmail && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
                      <span>Loading more...</span>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
