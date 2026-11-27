/**
 * Imperative view of the live-board TanStack cache.
 *
 * Some consumers — WebSocket handlers, cross-store relationship helpers
 * (chat ↔ email), long-running React effects — need to read the current
 * `LiveBoardEntry[]` outside a component render. This helper flattens
 * every cache entry under `liveBoardKeys.all(scopeKey)` (single-page
 * `list` responses and `infinite` `InfiniteData` alike) into one
 * de-duplicated array keyed by the primary driver's UUID.
 *
 * When the table is unmounted the cache may be empty — callers should
 * treat the result as "best effort" and bail out gracefully.
 *
 * ## Why every shape is checked at runtime
 *
 * `liveBoardKeys.all(scopeKey)` is `["live-board", scopeKey]` — a PREFIX, and
 * `getQueriesData` prefix-matches. Four different queries live under it:
 *
 *   list           → LiveBoardListResponse        (has `drivers`)
 *   infinite       → InfiniteData<…>              (has `pages[].drivers`)
 *   stats          → aggregate totals             (NO `drivers`)
 *   loadWaypoints  → a Load, via `loadsGetLoad`   (NO `drivers`)
 *
 * This used to declare the result as `LiveBoardListResponse | InfiniteData<…>`
 * and iterate `page.drivers` on faith. `getQueriesData<T>` is an unchecked
 * generic, so the compiler believed it — and once anything opened the
 * Appointment editor (seeding a `load-waypoints` entry) the next read threw
 * `TypeError: … .drivers is not iterable`. That throw lands mid-render, because
 * `chat-header` / `floating-email-bridge` call the relationship getters in the
 * component body and the `use*Relationship` hooks do the work in a `useMemo` —
 * so it took the tree down instead of degrading.
 *
 * A key added under this prefix tomorrow must not be able to do that again, so
 * the shape is proven here rather than asserted.
 */
import type { QueryClient } from "@tanstack/react-query";

import type { LiveBoardEntry, LiveBoardListResponse } from "@/features/live-board/model/types";

import type { QueryScope } from "@/shared/api/create-query-keys";
import { liveBoardKeys } from "../api/query-keys";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** A list response is exactly "an object whose `drivers` is an array". */
const isListResponse = (value: unknown): value is LiveBoardListResponse =>
  isObject(value) && Array.isArray(value.drivers);

/**
 * The list pages inside one cache entry — none when the entry is some other
 * query's payload. An `InfiniteData` is filtered page by page: a half-written
 * cache entry is worth reading for the pages that ARE list responses.
 */
const listPagesOf = (data: unknown): LiveBoardListResponse[] => {
  if (!isObject(data)) return [];
  if (Array.isArray(data.pages)) return data.pages.filter(isListResponse);
  return isListResponse(data) ? [data] : [];
};

/**
 * Return every `LiveBoardEntry` currently in cache for `scopeKey`,
 * de-duplicated by the primary driver's UUID (first entry wins — the
 * infinite query's first page is the freshest snapshot).
 */
export const getLiveBoardEntriesFromCache = (
  queryClient: QueryClient,
  scopeKey: QueryScope,
): LiveBoardEntry[] => {
  // Deliberately un-generic: the prefix returns several unrelated shapes, and
  // naming one of them here is what hid the bug above.
  const queries = queryClient.getQueriesData({ queryKey: liveBoardKeys.all(scopeKey) });

  const seen = new Set<string>();
  const out: LiveBoardEntry[] = [];

  for (const [, data] of queries) {
    for (const page of listPagesOf(data)) {
      for (const entry of page.drivers) {
        // A row's own `drivers` comes from the same payload, but an entry can
        // arrive mid-patch from the realtime layer — skip rather than throw.
        if (!Array.isArray(entry?.drivers)) continue;
        const primary = entry.drivers.find((d) => d.is_primary) ?? entry.drivers[0];
        const key = primary?.uuid;
        if (!key || seen.has(key)) continue;
        seen.add(key);
        out.push(entry);
      }
    }
  }

  return out;
};
