/**
 * Helpers for exhausting paginated list endpoints.
 *
 * The backend caps `limit` at 100, so a single `{ limit: 100 }` request is NOT
 * "all rows" — directory-style joins built that way silently truncate once a
 * tenant crosses 100 records. Use `fetchAllPages` for uuid→name directories
 * and other "need the whole set" reads.
 */

/** Backend-enforced maximum page size for list endpoints. */
export const MAX_PAGE_LIMIT = 100;

interface PageMetaLike {
  page?: number;
  limit?: number;
  total?: number;
  has_next?: boolean;
}

interface PageLike<T> {
  items?: T[] | null;
  meta?: PageMetaLike;
}

/**
 * Fetches pages sequentially until the envelope reports exhaustion
 * (`meta.has_next`, falling back to `page * limit < total`, falling back to a
 * short page). `maxPages` is a runaway guard — a directory join that needs
 * more than `maxPages × limit` rows is the wrong tool for the job.
 */
export async function fetchAllPages<T>(
  fetchPage: (pagination: { page: number; limit: number }) => Promise<PageLike<T>>,
  { limit = MAX_PAGE_LIMIT, maxPages = 50 }: { limit?: number; maxPages?: number } = {},
): Promise<T[]> {
  const all: T[] = [];

  for (let page = 1; page <= maxPages; page += 1) {
    const response = await fetchPage({ page, limit });
    const items = response.items ?? [];
    all.push(...items);

    const meta = response.meta;
    const hasNext =
      meta?.has_next ??
      (meta?.page != null && meta.limit != null && meta.total != null
        ? meta.page * meta.limit < meta.total
        : items.length === limit);

    if (!hasNext) break;
  }

  return all;
}

/**
 * Drains several filtered reads of one list in parallel and unions them by
 * identity, first occurrence winning.
 *
 * The `filters` envelope is a flat, AND-composed field→ops map with no `$or`,
 * so an "either of two relations" scope — a claim naming a driver as its first
 * *or* second driver — cannot be a single request. Ask once per relation and
 * merge here; a row matching both appears once.
 *
 * The union is only as ordered as the variants that produced it (each is sorted
 * independently), so callers that care about order re-sort the result.
 */
export async function fetchAllPagesUnion<T>(
  variants: Array<(pagination: { page: number; limit: number }) => Promise<PageLike<T>>>,
  identify: (item: T) => string,
  options: { limit?: number; maxPages?: number } = {},
): Promise<T[]> {
  const drained = await Promise.all(variants.map((fetchPage) => fetchAllPages(fetchPage, options)));

  const byId = new Map<string, T>();
  for (const items of drained) {
    for (const item of items) {
      const id = identify(item);
      if (!byId.has(id)) byId.set(id, item);
    }
  }

  return [...byId.values()];
}
