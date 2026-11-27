"use client";

/**
 * Factory for envelope-paginated infinite list queries.
 *
 * Dozens of feature hooks clone the same `useInfiniteQuery` skeleton: 1-based
 * `initialPageParam`, a `getNextPageParam` that reads the list envelope, and a
 * `useFlattenInfinitePages` row flatten surfaced as `rows`/`total`/`hasNext`.
 * `useInfiniteListQuery` centralizes that skeleton; the caller keeps full
 * control of the query key, the request itself, and any TanStack passthrough
 * options (`enabled`, `staleTime`, `placeholderData`, …):
 *
 *   return useInfiniteListQuery({
 *     queryKey: trucksKeys.list(scopeKey, { ...params, _infinite: true }),
 *     queryFn: (page) => trucksListTrucks({ ...params, page, limit: 50 }),
 *     mapPage: (p) => p.items?.map(mapApiTruckToRow) ?? [],
 *     enabled: Boolean(scopeKey),
 *   });
 *
 * Cutoffs — the backend exposes three pagination shapes, all supported:
 *   "has_next" (default) → another page while `meta.has_next`
 *   "pages"              → another page while `meta.page < meta.pages`
 *   "total"              → another page while `meta.page * meta.limit < meta.total`
 * Flat envelopes (pagination fields on the page itself instead of under
 * `meta`) are read the same way.
 *
 * Hooks with a custom `select`/aggregation or a non-envelope cutoff should
 * keep their hand-written `useInfiniteQuery` — `select` is deliberately not
 * accepted here.
 */

import { useInfiniteQuery } from "@tanstack/react-query";
import type {
  DefaultError,
  InfiniteData,
  QueryKey,
  UseInfiniteQueryOptions,
} from "@tanstack/react-query";

import { useFlattenInfinitePages } from "@/shared/hooks";

/** Envelope field that decides whether another page exists. */
export type PaginationCutoff = "has_next" | "pages" | "total";

/** Pagination fields of the unified list envelope (or a flat legacy one). */
interface EnvelopeMeta {
  page?: number | null;
  limit?: number | null;
  total?: number | null;
  pages?: number | null;
  has_next?: boolean | null;
}

type EnvelopeLike = EnvelopeMeta & { meta?: EnvelopeMeta | null };

/** Pagination meta of a page — nested `{ meta }` envelope or flat fields. */
export const envelopeMeta = (page: unknown): EnvelopeMeta => {
  const envelope = page as EnvelopeLike | null | undefined;
  return envelope?.meta ?? envelope ?? {};
};

/** Default page→rows transform: the envelope's `items`, null-safe. */
export const envelopeItems = <TRow>(page: { items?: TRow[] | null }): TRow[] => page.items ?? [];

/** Builds the `getNextPageParam` reading the list envelope with `cutoff`. */
export const nextPageParamFromEnvelope =
  (cutoff: PaginationCutoff) =>
  (lastPage: unknown): number | undefined => {
    const meta = envelopeMeta(lastPage);
    const page = meta.page ?? 1;
    switch (cutoff) {
      case "has_next":
        return meta.has_next ? page + 1 : undefined;
      case "pages":
        return meta.pages != null && page < meta.pages ? page + 1 : undefined;
      case "total":
        return meta.limit != null && meta.total != null && page * meta.limit < meta.total
          ? page + 1
          : undefined;
    }
  };

/** Row type inferred from the envelope's `items` when no `mapPage` is given. */
type PageItems<TPage> = TPage extends { items?: ReadonlyArray<infer TItem> | null } ? TItem : never;

export interface UseInfiniteListQueryOptions<TPage, TRow> extends Omit<
  UseInfiniteQueryOptions<TPage, DefaultError, InfiniteData<TPage, number>, QueryKey, number>,
  "queryFn" | "initialPageParam" | "getNextPageParam" | "select"
> {
  /** Fetches one 1-based page of the list. */
  queryFn: (page: number) => Promise<TPage>;
  /** Envelope cutoff deciding whether another page exists. Default `"has_next"`. */
  cutoff?: PaginationCutoff;
  /**
   * Pure per-page row transform — the result is cached against the page
   * object (see `useFlattenInfinitePages`). Default: `page.items ?? []`.
   */
  mapPage?: (page: TPage, pageIndex: number) => TRow[];
}

/**
 * Envelope-paginated infinite list query: `useInfiniteQuery` plus the
 * standard `rows` / `total` / `hasNext` surface.
 */
export function useInfiniteListQuery<TPage extends object, TRow = PageItems<TPage>>(
  options: UseInfiniteListQueryOptions<TPage, TRow>,
) {
  const { queryFn, cutoff = "has_next", mapPage, ...queryOptions } = options;

  const query = useInfiniteQuery<
    TPage,
    DefaultError,
    InfiniteData<TPage, number>,
    QueryKey,
    number
  >({
    ...queryOptions,
    queryFn: ({ pageParam }) => queryFn(pageParam),
    initialPageParam: 1,
    getNextPageParam: nextPageParamFromEnvelope(cutoff),
  });

  const rows = useFlattenInfinitePages<TPage, TRow>(
    query.data?.pages,
    mapPage ?? ((page) => envelopeItems(page as { items?: TRow[] | null })),
  );

  return {
    ...query,
    rows,
    total: envelopeMeta(query.data?.pages[0]).total ?? 0,
    hasNext: query.hasNextPage,
  };
}
