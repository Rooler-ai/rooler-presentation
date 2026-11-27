import { useMemo, useRef } from "react";

/**
 * Flatten React Query infinite-query pages into a single array, caching the
 * mapped result per page object.
 *
 * React Query keeps every already-loaded page's object identity stable across
 * `fetchNextPage` (it only appends a new page). Caching by page object means
 * previously-loaded rows keep their identity, so downstream memoization — e.g.
 * the data-grid cell memo keyed on `row.original` — holds and only the newly
 * fetched page renders. Without this, mapping every page on each append gives all
 * rows new identities → the whole virtualized body re-renders → scroll freeze.
 *
 * `mapPage` must be a pure transform of a single page (no render-scoped deps): it
 * runs once per page object and the result is cached against that object. The
 * WeakMap self-evicts pages that React Query replaces (refetch / invalidate).
 *
 * @example
 * const rows = useFlattenInfinitePages(query.data?.pages, (p) => p.items.map(mapToRow));
 */
export function useFlattenInfinitePages<TPage extends object, TItem>(
  pages: readonly TPage[] | undefined,
  mapPage: (page: TPage, pageIndex: number) => TItem[],
): TItem[] {
  const cacheRef = useRef<WeakMap<TPage, TItem[]>>(new WeakMap());
  // Always invoke the latest mapPage on a cache miss without making it a memo
  // dependency (callbacks are new each render; rows are keyed by page identity).
  const mapPageRef = useRef(mapPage);
  mapPageRef.current = mapPage;

  return useMemo(() => {
    if (!pages?.length) return [];
    const cache = cacheRef.current;
    return pages.flatMap((page, pageIndex) => {
      const cached = cache.get(page);
      if (cached) return cached;
      const mapped = mapPageRef.current(page, pageIndex);
      cache.set(page, mapped);
      return mapped;
    });
  }, [pages]);
}
