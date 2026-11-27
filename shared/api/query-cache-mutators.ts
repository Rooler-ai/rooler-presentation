import {
  partialMatchKey,
  skipToken,
  type QueryClient,
  type QueryFilters,
  type QueryKey,
  type InfiniteData,
} from "@tanstack/react-query";

export interface InvalidateRefetchableOptions {
  /** A key prefix left untouched — neither invalidated nor refetched (a query another path just refetched). */
  excludeKey?: QueryKey;
}

/**
 * App-wide "refetch everything" (manual refresh, realtime reconnect).
 * skipToken queries have no callable queryFn — refetching them just logs errors,
 * so they are excluded. `excludeKey` keeps one more out: `invalidateQueries`
 * refetches an active query whatever its `staleTime`, so a query refetched
 * by the same incident a moment earlier would be fetched twice (the second
 * cancelling the first).
 */
export function invalidateRefetchableQueries(
  queryClient: QueryClient,
  { excludeKey }: InvalidateRefetchableOptions = {},
): Promise<void> {
  return queryClient.invalidateQueries({
    refetchType: "active",
    predicate: (query) =>
      query.options.queryFn !== skipToken &&
      !(excludeKey && partialMatchKey(query.queryKey, excludeKey)),
  });
}

export interface PatchDetailOptions {
  /**
   * Match the key exactly. A detail key is usually also the prefix of the
   * detail's sub-queries (`[...detail, "ai-summary"]`, `"telematics"`, …) whose
   * data has other shapes — an updater that spreads fields or returns a whole
   * entity would write into them too.
   */
  exact?: boolean;
}

/**
 * Patches a single cached item (e.g., detail query)
 */
export function patchDetailCache<T>(
  queryClient: QueryClient,
  queryKey: readonly unknown[],
  updater: (prev: T) => T,
  { exact = false }: PatchDetailOptions = {},
): void {
  queryClient.setQueriesData<T>({ queryKey, exact }, (prev) => {
    if (prev === undefined || prev === null) return prev;
    return updater(prev);
  });
}

/**
 * Patches ONE detail query (exact key — never its sub-queries), or refetches
 * it when there is nothing sound to patch: no data yet, or an error state.
 * The error case is the asset "moved" page — a 404 for a unit at a company
 * outside the selection — which a move back INTO the selection must clear;
 * a patch would leave it stuck on the 404 until a reload.
 */
export function patchOrRefetchDetail<T>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  updater: (prev: T) => T,
): void {
  const state = queryClient.getQueryState<T>(queryKey);
  if (!state) return;
  if (state.data === undefined || state.data === null || state.status === "error") {
    void queryClient.invalidateQueries({ queryKey, exact: true });
    return;
  }
  queryClient.setQueryData<T>(queryKey, (prev) =>
    prev === undefined || prev === null ? prev : updater(prev),
  );
}

export interface PatchListOptions {
  /**
   * Property holding the list inside a page object (e.g. `"items"`). When set,
   * ONLY that array is scanned — prefer this whenever the page shape is known:
   * without it every array property of every matched page is scanned, so the
   * `predicate` must be defensive against foreign shapes (stats/aggregate
   * queries under the same key prefix).
   */
  listKey?: string;
}

/**
 * Patches items inside list queries. Supports standard arrays, InfiniteData structures,
 * and page objects that contain a list (e.g., { drivers: Driver[] } or { items: Load[] }).
 */
export function patchListCache<TItem>(
  queryClient: QueryClient,
  queryKey: readonly unknown[],
  predicate: (item: TItem) => boolean,
  updater: (item: TItem) => TItem,
  options?: PatchListOptions,
): void {
  queryClient.setQueriesData<unknown>({ queryKey }, (prev: unknown) => {
    if (prev === undefined || prev === null) return prev;

    if (isInfiniteData(prev)) {
      let dirty = false;
      const pages = prev.pages.map((page) => {
        const result = patchPage(page, predicate, updater, options);
        if (result !== page) dirty = true;
        return result;
      });
      return dirty ? { ...prev, pages } : prev;
    }

    return patchPage(prev, predicate, updater, options);
  });
}

/**
 * Removes matching items from list queries — the counterpart of
 * `patchListCache` for a row that must disappear (e.g. a WS `remove` event).
 * Same page shapes: flat arrays, `InfiniteData`, and page objects with a list
 * property (prefer `options.listKey` whenever the shape is known).
 */
export function removeFromListCache<TItem>(
  queryClient: QueryClient,
  queryKey: readonly unknown[],
  predicate: (item: TItem) => boolean,
  options?: PatchListOptions,
): void {
  queryClient.setQueriesData<unknown>({ queryKey }, (prev: unknown) => {
    if (prev === undefined || prev === null) return prev;

    if (isInfiniteData(prev)) {
      let dirty = false;
      const pages = prev.pages.map((page) => {
        const result = removeFromPage(page, predicate, options);
        if (result !== page) dirty = true;
        return result;
      });
      return dirty ? { ...prev, pages } : prev;
    }

    return removeFromPage(prev, predicate, options);
  });
}

function removeFromPage<TItem>(
  page: unknown,
  predicate: (item: TItem) => boolean,
  options?: PatchListOptions,
): unknown {
  const without = (list: unknown[]): unknown[] =>
    list.filter((item) => !(item && typeof item === "object" && predicate(item as TItem)));

  if (Array.isArray(page)) {
    const next = without(page);
    return next.length === page.length ? page : next;
  }

  if (typeof page === "object" && page !== null) {
    let dirtyPage = false;
    const updatedPage = { ...page } as Record<string, unknown>;
    const keys = options?.listKey ? [options.listKey] : Object.keys(page);
    for (const key of keys) {
      const value = (page as Record<string, unknown>)[key];
      if (Array.isArray(value)) {
        const next = without(value);
        if (next.length !== value.length) {
          updatedPage[key] = next;
          dirtyPage = true;
        }
      }
    }
    return dirtyPage ? updatedPage : page;
  }

  return page;
}

export interface AppendToListOptions extends PatchListOptions {
  /** Skip the append when any cached item already matches (dedupe guard). */
  isSame?: (item: unknown) => boolean;
}

/**
 * Appends an item to the LAST page of matching list queries — for a WS
 * `upsert` of a row the cache doesn't hold yet. The caller narrows `filters`
 * to the variants where an unconditional append is valid (e.g. unfiltered
 * lists whose display order is client-sorted); server-filtered variants
 * should be refetched instead, since the client can't evaluate membership.
 */
export function appendToListCache<TItem>(
  queryClient: QueryClient,
  filters: QueryFilters,
  item: TItem,
  options?: AppendToListOptions,
): void {
  queryClient.setQueriesData<unknown>(filters, (prev: unknown) => {
    if (prev === undefined || prev === null) return prev;

    if (isInfiniteData(prev)) {
      if (prev.pages.length === 0) return prev;
      if (options?.isSame && prev.pages.some((page) => pageContains(page, options.isSame!))) {
        return prev;
      }
      const lastIndex = prev.pages.length - 1;
      const appended = appendToPage(prev.pages[lastIndex], item, options);
      if (appended === prev.pages[lastIndex]) return prev;
      const pages = [...prev.pages];
      pages[lastIndex] = appended;
      return { ...prev, pages };
    }

    if (options?.isSame && pageContains(prev, options.isSame)) return prev;
    return appendToPage(prev, item, options);
  });
}

function pageContains(page: unknown, isSame: (item: unknown) => boolean): boolean {
  if (Array.isArray(page))
    return page.some((item) => item && typeof item === "object" && isSame(item));
  if (typeof page === "object" && page !== null) {
    return Object.values(page).some(
      (value) =>
        Array.isArray(value) &&
        value.some((item) => item && typeof item === "object" && isSame(item)),
    );
  }
  return false;
}

function appendToPage<TItem>(page: unknown, item: TItem, options?: PatchListOptions): unknown {
  if (Array.isArray(page)) return [...page, item];
  if (typeof page === "object" && page !== null) {
    const keys = options?.listKey ? [options.listKey] : Object.keys(page);
    for (const key of keys) {
      const value = (page as Record<string, unknown>)[key];
      if (Array.isArray(value)) {
        return { ...page, [key]: [...value, item] };
      }
    }
  }
  return page;
}

function isInfiniteData(data: unknown): data is InfiniteData<unknown> {
  return (
    typeof data === "object" &&
    data !== null &&
    "pages" in data &&
    Array.isArray((data as { pages: unknown }).pages)
  );
}

function patchPage<TItem>(
  page: unknown,
  predicate: (item: TItem) => boolean,
  updater: (item: TItem) => TItem,
  options?: PatchListOptions,
): unknown {
  // Scenario A: Page is a flat array
  if (Array.isArray(page)) {
    let dirty = false;
    const next = page.map((item) => {
      if (item && typeof item === "object" && predicate(item as TItem)) {
        dirty = true;
        return updater(item as TItem);
      }
      return item;
    });
    return dirty ? next : page;
  }

  // Scenario B: Page is an object with an array property (e.g., page.drivers or page.items)
  if (typeof page === "object" && page !== null) {
    let dirtyPage = false;
    const updatedPage = { ...page } as Record<string, unknown>;

    const keys = options?.listKey ? [options.listKey] : Object.keys(page);
    for (const key of keys) {
      const value = (page as Record<string, unknown>)[key];
      if (Array.isArray(value)) {
        let dirtyArray = false;
        const nextArray = value.map((item) => {
          if (item && typeof item === "object" && predicate(item as TItem)) {
            dirtyArray = true;
            return updater(item as TItem);
          }
          return item;
        });

        if (dirtyArray) {
          updatedPage[key] = nextArray;
          dirtyPage = true;
        }
      }
    }

    return dirtyPage ? updatedPage : page;
  }

  return page;
}
