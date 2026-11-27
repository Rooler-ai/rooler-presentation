/**
 * Email Threads Store
 *
 * Zustand store for managing email thread state.
 * Handles thread list, unread counts, and mark-as-read operations.
 *
 * Features:
 * - Store email threads with unread status (cached)
 * - Separate search results storage (in-memory, not persisted)
 * - Mark threads as read (optimistic updates)
 * - Sync with WebSocket responses
 *
 * Pattern matches Telegram dialogs store:
 * - `threads` = cached threads (like telegram's `dialogs`)
 * - `searchResults` = search results (in-memory only)
 * - `isSearchMode` = flag to switch between views
 */

import { create } from "zustand";

/**
 * Thread participant
 */
export interface ThreadParticipant {
  name: string;
  email: string;
}

/**
 * Email Thread interface (full structure for store)
 * Matches the API EmailThread type with grant_uuid for filtering
 */
export interface EmailThreadState {
  id: string;
  grant_id: string;
  grant_uuid: string; // Added for filtering by grant in store
  subject: string;
  participants: ThreadParticipant[];
  snippet: string;
  folders: string[];
  starred: boolean;
  unread: boolean;
  has_attachments: boolean;
  message_count: number;
  earliest_message_date: string;
  latest_message_received_date: string;
  latest_message_sent_date: string;
  created_at: string;
  updated_at: string;
}

/**
 * Email Threads State Interface
 */
export interface EmailThreadsState {
  // Data - Cached threads (persisted view)
  threads: Map<string, EmailThreadState>; // key: thread_id
  version: number; // Increment to force re-renders when Map changes
  lastFetched: Record<string, number>; // key: grant_uuid, value: timestamp
  /**
   * Pagination cursor of the *next* thread page, per grant. It lives next to
   * `lastFetched` on purpose: the fetch gate is here, so the cursor has to be
   * here too — kept in component state it was lost on every remount while
   * `lastFetched` still suppressed the refetch, which silently killed the
   * list's infinite scroll. `undefined` = no more pages.
   */
  nextCursor: Record<string, string | undefined>; // key: grant_uuid

  // Data - Search results (NOT persisted, in-memory only)
  searchResults: Map<string, EmailThreadState>; // key: thread_id
  searchVersion: number;
  isSearchMode: boolean; // Flag to know if we're showing search results

  // Actions - Thread Management
  /**
   * Replace a grant's threads with a freshly fetched first page. `nextCursor`
   * is that page's `next_cursor` — passed HERE, not in a second call, because
   * every writer that sets `lastFetched` (the app bootstrap, the chat sidebar,
   * the live board's list) thereby tells the sidebar "already loaded"; one
   * that forgot the cursor left it with nothing to page by, and the list
   * silently ended at the first 20. `undefined` = the server has no more.
   */
  setThreads: (threads: EmailThreadState[], grant_uuid: string, nextCursor?: string) => void;
  setNextCursor: (grant_uuid: string, cursor: string | undefined) => void;
  setSearchResults: (threads: EmailThreadState[]) => void;
  /**
   * Add or update a thread. `restoreToSearch` re-inserts it into the visible
   * search results too — for rolling back an optimistic delete while in search
   * mode, where `deleteThread` already dropped the id from `searchResults`.
   */
  addThread: (thread: EmailThreadState, options?: { restoreToSearch?: boolean }) => void;
  updateThread: (thread_id: string, updates: Partial<EmailThreadState>) => void;
  clearSearch: () => void; // Exit search mode, show cached threads

  // Actions - Mark as Read
  markThreadAsRead: (thread_id: string) => void;
  markThreadAsReadConfirmed: (thread_id: string) => void; // Called by WebSocket response

  // Actions - Delete Thread
  deleteThread: (thread_id: string) => void; // Optimistically remove thread from store

  // Actions - Message Events (WebSocket)
  handleMessageCreated: (
    thread_id: string,
    grant_uuid: string,
    message_data: {
      unread: boolean;
      has_attachments: boolean;
      subject?: string | null;
      snippet?: string | null;
    },
  ) => void;

  // Actions - Helpers
  getThread: (thread_id: string) => EmailThreadState | undefined;
  getThreadsByGrant: (grant_uuid: string) => EmailThreadState[];
  getActiveThreadsByGrant: (grant_uuid: string) => EmailThreadState[]; // Returns search or cached based on mode
  getUnreadCount: (grant_uuid?: string) => number;

  // Actions - State Management
  clearThreads: () => void;
  /** Drops one grant's fetch stamp so the list reloads from the server. */
  invalidateGrant: (grant_uuid: string) => void;
  reset: () => void;
}

/**
 * Initial state
 */
const initialState = {
  threads: new Map<string, EmailThreadState>(),
  version: 0,
  lastFetched: {} as Record<string, number>,
  nextCursor: {} as Record<string, string | undefined>,
  searchResults: new Map<string, EmailThreadState>(),
  searchVersion: 0,
  isSearchMode: false,
};

/**
 * Email Threads Store
 *
 * @example
 * ```tsx
 * const { markThreadAsRead, getUnreadCount } = useEmailThreadsStore();
 *
 * // Mark a thread as read (optimistic)
 * markThreadAsRead('thread-123');
 *
 * // Get unread count
 * const unreadCount = getUnreadCount('grant-uuid-123');
 *
 * // Search mode
 * setSearchResults(searchResults); // Enter search mode
 * clearSearch(); // Exit search mode, show cached threads
 * ```
 */
export const useEmailThreadsStore = create<EmailThreadsState>((set, get) => ({
  ...initialState,

  /**
   * Set threads (replace existing cached threads for a grant)
   * Does NOT affect search results
   * Useful when loading fresh data from API
   *
   * Handles edge case: Microsoft provider sends messages grouped by thread_id,
   * so we deduplicate and aggregate data (latest date, any unread, any attachments)
   */
  setThreads: (threads: EmailThreadState[], grant_uuid: string, nextCursor?: string) => {
    const { threads: existingThreads, isSearchMode: _isSearchMode } = get();
    const threadsMap = new Map(existingThreads);

    // Remove existing threads for this grant
    threadsMap.forEach((thread, id) => {
      if (thread.grant_uuid === grant_uuid) {
        threadsMap.delete(id);
      }
    });

    // Deduplicate and aggregate threads by ID (handles Microsoft messages-as-threads)
    const deduplicatedMap = new Map<string, EmailThreadState>();

    threads.forEach((thread) => {
      const existingThread = deduplicatedMap.get(thread.id);

      if (!existingThread) {
        // First occurrence of this thread
        deduplicatedMap.set(thread.id, thread);
      } else {
        // Thread already exists - aggregate data
        const latestDate =
          thread.latest_message_received_date > existingThread.latest_message_received_date
            ? thread.latest_message_received_date
            : existingThread.latest_message_received_date;

        deduplicatedMap.set(thread.id, {
          ...existingThread,
          // Keep latest message date
          latest_message_received_date: latestDate,
          // Mark unread if ANY message is unread
          unread: existingThread.unread || thread.unread,
          // Mark has_attachments if ANY message has attachments
          has_attachments: existingThread.has_attachments || thread.has_attachments,
          // Use snippet from the most recent message
          snippet:
            thread.latest_message_received_date > existingThread.latest_message_received_date
              ? thread.snippet
              : existingThread.snippet,
          // Use subject from most recent (in case it changed)
          subject: thread.subject || existingThread.subject,
          // Merge participants (deduplicate by email)
          participants: Array.from(
            new Map(
              [...existingThread.participants, ...thread.participants].map((p) => [p.email, p]),
            ).values(),
          ),
        });
      }
    });

    // Add deduplicated threads to main map
    deduplicatedMap.forEach((thread, id) => {
      threadsMap.set(id, thread);
    });

    set((state) => ({
      threads: threadsMap,
      version: state.version + 1,
      lastFetched: { ...state.lastFetched, [grant_uuid]: Date.now() },
      nextCursor: { ...state.nextCursor, [grant_uuid]: nextCursor },
      // Exit search mode when loading fresh data
      isSearchMode: false,
      searchResults: new Map(),
      searchVersion: 0,
    }));
  },

  /**
   * Set search results (separate from cached threads)
   * Enters search mode - UI should show searchResults instead of threads
   *
   * Handles edge case: Deduplicates threads by ID and aggregates data
   */
  setSearchResults: (threads: EmailThreadState[]) => {
    // Deduplicate and aggregate threads by ID (same logic as setThreads)
    const searchResultsMap = new Map<string, EmailThreadState>();

    threads.forEach((thread) => {
      const existingThread = searchResultsMap.get(thread.id);

      if (!existingThread) {
        searchResultsMap.set(thread.id, thread);
      } else {
        // Thread already exists - aggregate data
        const latestDate =
          thread.latest_message_received_date > existingThread.latest_message_received_date
            ? thread.latest_message_received_date
            : existingThread.latest_message_received_date;

        searchResultsMap.set(thread.id, {
          ...existingThread,
          latest_message_received_date: latestDate,
          unread: existingThread.unread || thread.unread,
          has_attachments: existingThread.has_attachments || thread.has_attachments,
          snippet:
            thread.latest_message_received_date > existingThread.latest_message_received_date
              ? thread.snippet
              : existingThread.snippet,
          subject: thread.subject || existingThread.subject,
          participants: Array.from(
            new Map(
              [...existingThread.participants, ...thread.participants].map((p) => [p.email, p]),
            ).values(),
          ),
        });
      }
    });

    set((state) => ({
      searchResults: searchResultsMap,
      searchVersion: state.searchVersion + 1,
      isSearchMode: true,
    }));
  },

  /**
   * Clear search mode and show cached threads
   */
  clearSearch: () => {
    set({
      searchResults: new Map(),
      searchVersion: 0,
      isSearchMode: false,
    });
  },

  /**
   * Add or update a single thread in cached threads
   * Also updates search results if the thread exists there
   */
  setNextCursor: (grant_uuid: string, cursor: string | undefined) => {
    set((state) => ({
      nextCursor: { ...state.nextCursor, [grant_uuid]: cursor },
    }));
  },

  addThread: (thread: EmailThreadState, options?: { restoreToSearch?: boolean }) => {
    const { threads, searchResults, isSearchMode } = get();
    const newThreads = new Map(threads);
    newThreads.set(thread.id, thread);

    // Also update search results if in search mode and thread exists there
    // (or the caller is putting a deleted row back into the visible list)
    const touchesSearch =
      isSearchMode && (searchResults.has(thread.id) || options?.restoreToSearch === true);
    const newSearchResults = touchesSearch
      ? new Map(searchResults).set(thread.id, thread)
      : searchResults;

    set((state) => ({
      threads: newThreads,
      version: state.version + 1,
      searchResults: newSearchResults,
      searchVersion: touchesSearch ? state.searchVersion + 1 : state.searchVersion,
    }));
  },

  /**
   * Update a thread with partial data
   * Updates both cached threads and search results if applicable
   */
  updateThread: (thread_id: string, updates: Partial<EmailThreadState>) => {
    const { threads, searchResults, isSearchMode } = get();
    const existingThread = threads.get(thread_id);

    if (!existingThread) {
      console.warn("[Email Threads Store] Thread not found for update:", thread_id);
      return;
    }

    const updatedThread = { ...existingThread, ...updates };

    // Update cached threads
    const newThreads = new Map(threads);
    newThreads.set(thread_id, updatedThread);

    // Update search results if applicable
    const newSearchResults =
      isSearchMode && searchResults.has(thread_id)
        ? new Map(searchResults).set(thread_id, updatedThread)
        : searchResults;

    set((state) => ({
      threads: newThreads,
      version: state.version + 1,
      searchResults: newSearchResults,
      searchVersion:
        isSearchMode && searchResults.has(thread_id)
          ? state.searchVersion + 1
          : state.searchVersion,
    }));
  },

  /**
   * Mark thread as read (optimistic update)
   * Updates both cached threads and search results
   * Called immediately when user clicks on thread
   */
  markThreadAsRead: (thread_id: string) => {
    const { threads, searchResults, isSearchMode } = get();
    const thread = threads.get(thread_id);
    const searchThread = searchResults.get(thread_id);

    // A searched-for thread need not be in the cached pages at all — the
    // panel's search reaches past what has been paged in — so either map
    // holding it is enough; only a thread known to neither is a no-op.
    if (!thread && !searchThread) {
      console.warn("[Email Threads Store] Thread not found for mark as read:", thread_id);
      return;
    }

    // Update cached threads
    const newThreads = thread
      ? new Map(threads).set(thread_id, { ...thread, unread: false })
      : threads;

    // Update search results if applicable
    const newSearchResults =
      isSearchMode && searchThread
        ? new Map(searchResults).set(thread_id, { ...searchThread, unread: false })
        : searchResults;

    set((state) => ({
      threads: newThreads,
      version: state.version + 1,
      searchResults: newSearchResults,
      searchVersion: isSearchMode && searchThread ? state.searchVersion + 1 : state.searchVersion,
    }));
  },

  /**
   * Mark thread as read confirmed (from WebSocket response)
   * Updates both cached threads and search results
   * Called when server confirms the mark-as-read operation
   */
  markThreadAsReadConfirmed: (thread_id: string) => {
    const { threads, searchResults, isSearchMode } = get();
    const thread = threads.get(thread_id);
    const searchThread = searchResults.get(thread_id);

    // A searched-for thread need not be in the cached pages at all — the
    // panel's search reaches past what has been paged in — so either map
    // holding it is enough; only a thread known to neither is a no-op.
    if (!thread && !searchThread) {
      console.warn("[Email Threads Store] Thread not found for confirmed mark as read:", thread_id);
      return;
    }

    // Update cached threads
    const newThreads = thread
      ? new Map(threads).set(thread_id, { ...thread, unread: false })
      : threads;

    // Update search results if applicable
    const newSearchResults =
      isSearchMode && searchThread
        ? new Map(searchResults).set(thread_id, { ...searchThread, unread: false })
        : searchResults;

    set((state) => ({
      threads: newThreads,
      version: state.version + 1,
      searchResults: newSearchResults,
      searchVersion: isSearchMode && searchThread ? state.searchVersion + 1 : state.searchVersion,
    }));
  },

  /**
   * Delete thread from store (optimistic update)
   * Removes from both cached threads and search results
   * Call the API separately to delete on server
   */
  deleteThread: (thread_id: string) => {
    const { threads, searchResults, isSearchMode } = get();

    // Remove from cached threads
    const newThreads = new Map(threads);
    newThreads.delete(thread_id);

    // Remove from search results if applicable
    const newSearchResults = new Map(searchResults);
    newSearchResults.delete(thread_id);

    set((state) => ({
      threads: newThreads,
      version: state.version + 1,
      searchResults: newSearchResults,
      searchVersion: isSearchMode ? state.searchVersion + 1 : state.searchVersion,
    }));
  },

  /**
   * Handle message_created WebSocket event
   * Updates thread when new message arrives
   * Updates both cached threads and search results
   */
  handleMessageCreated: (
    thread_id: string,
    grant_uuid: string,
    message_data: {
      unread: boolean;
      has_attachments: boolean;
      subject?: string | null;
      snippet?: string | null;
    },
  ) => {
    const { threads, searchResults, isSearchMode } = get();
    const existingThread = threads.get(thread_id);

    const now = new Date().toISOString();

    if (existingThread) {
      // Update existing thread in cached threads
      const updatedThread: EmailThreadState = {
        ...existingThread,
        message_count: existingThread.message_count + 1,
        latest_message_received_date: now,
        unread: message_data.unread,
        has_attachments: existingThread.has_attachments || message_data.has_attachments,
        subject: existingThread.subject || message_data.subject || existingThread.subject,
        snippet: message_data.snippet || existingThread.snippet,
        updated_at: now,
      };

      const newThreads = new Map(threads);
      newThreads.set(thread_id, updatedThread);

      // Also update search results if applicable
      const searchThread = searchResults.get(thread_id);
      const newSearchResults =
        isSearchMode && searchThread
          ? new Map(searchResults).set(thread_id, updatedThread)
          : searchResults;

      set((state) => ({
        threads: newThreads,
        version: state.version + 1,
        searchResults: newSearchResults,
        searchVersion: isSearchMode && searchThread ? state.searchVersion + 1 : state.searchVersion,
      }));
    } else {
      // Thread doesn't exist in store yet - create minimal entry
      // This can happen if user receives email before loading thread list

      const newThread: EmailThreadState = {
        id: thread_id,
        grant_id: grant_uuid,
        grant_uuid: grant_uuid,
        subject: message_data.subject || "(No Subject)",
        participants: [], // Unknown until we fetch full thread
        snippet: message_data.snippet || "",
        folders: [],
        starred: false,
        unread: message_data.unread,
        has_attachments: message_data.has_attachments,
        message_count: 1,
        earliest_message_date: now,
        latest_message_received_date: now,
        latest_message_sent_date: now,
        created_at: now,
        updated_at: now,
      };

      const newThreads = new Map(threads);
      newThreads.set(thread_id, newThread);
      set((state) => ({ threads: newThreads, version: state.version + 1 }));
    }
  },

  /**
   * Get a single thread by ID
   * Searches in current view (search results if in search mode, otherwise cached threads)
   */
  getThread: (thread_id: string) => {
    const { threads, searchResults, isSearchMode } = get();
    const activeThreads = isSearchMode ? searchResults : threads;
    return activeThreads.get(thread_id);
  },

  /**
   * Get all cached threads for a specific grant (ignores search mode)
   */
  getThreadsByGrant: (grant_uuid: string) => {
    const { threads } = get();
    return Array.from(threads.values()).filter((thread) => thread.grant_uuid === grant_uuid);
  },

  /**
   * Get active threads for a grant (search results OR cached based on mode)
   * Use this for displaying threads in UI
   */
  getActiveThreadsByGrant: (grant_uuid: string) => {
    const { threads, searchResults, isSearchMode } = get();
    const activeThreads = isSearchMode ? searchResults : threads;
    return Array.from(activeThreads.values()).filter((thread) => thread.grant_uuid === grant_uuid);
  },

  /**
   * Get unread count
   * If grant_uuid provided, returns count for that grant only
   * Otherwise returns total unread count across all grants
   */
  getUnreadCount: (grant_uuid?: string) => {
    const { threads } = get();

    let count = 0;

    threads.forEach((thread) => {
      if (thread.unread) {
        if (!grant_uuid || thread.grant_uuid === grant_uuid) {
          count++;
        }
      }
    });

    return count;
  },

  /**
   * Clear all threads
   */
  /**
   * The thread list is fetched once per grant and then cached here, so a
   * change made by this client (sending an email) would otherwise stay
   * invisible until a reload. Clearing the stamp — and only the stamp — makes
   * the section refetch while the current rows stay on screen.
   */
  invalidateGrant: (grant_uuid: string) => {
    set((state) => ({
      lastFetched: Object.fromEntries(
        Object.entries(state.lastFetched).filter(([uuid]) => uuid !== grant_uuid),
      ),
      // The refetch restarts at page 1, so the old cursor no longer applies.
      nextCursor: { ...state.nextCursor, [grant_uuid]: undefined },
    }));
  },

  clearThreads: () => {
    set({
      threads: new Map(),
      version: 0,
      nextCursor: {},
      searchResults: new Map(),
      searchVersion: 0,
      isSearchMode: false,
    });
  },

  /**
   * Reset store to initial state
   */
  reset: () => {
    set(initialState);
  },
}));

/**
 * Selectors for optimized re-renders
 */
// Cached threads
export const selectThreads = (state: EmailThreadsState) => state.threads;

/** Next-page cursor for one grant; `undefined` once the list is exhausted. */
export const selectNextCursor = (grant_uuid: string | undefined) => (state: EmailThreadsState) =>
  grant_uuid ? state.nextCursor[grant_uuid] : undefined;

// Search results
export const selectIsSearchMode = (state: EmailThreadsState) => state.isSearchMode;

// Active view (automatically picks search results or cached threads)
export const selectActiveThreads = (state: EmailThreadsState) =>
  state.isSearchMode ? state.searchResults : state.threads;

/**
 * Reactive unread-thread count for the chat-button badge. Subscribes to the
 * `threads` Map (replaced on every mutation: setThreads / markThreadAsRead /
 * handleMessageCreated / deleteThread), so zustand re-renders subscribers on
 * every change. Returns a primitive — safe for the shallow-equality check.
 */
export const selectUnreadCount = (state: EmailThreadsState) => {
  let count = 0;
  state.threads.forEach((thread) => {
    if (thread.unread) count++;
  });
  return count;
};
