"use client";

import { useInfiniteQuery, type QueryKey } from "@tanstack/react-query";

import type { AppSharedQuerykitPageMeta } from "@/shared/api/generated/models";
import { useFlattenInfinitePages } from "@/shared/hooks";

/** Rows per page of every mail security list unless the caller passes `limit`. */
export const MAIL_SECURITY_PAGE_LIMIT = 50;

type QuerykitPage<TItem> = { items?: TItem[]; meta: AppSharedQuerykitPageMeta };

/**
 * One querykit list as an infinite query (the AR invoices canon,
 * `useInfiniteArInvoicesQuery`): `rows` flattened across pages, `total` from
 * the first page's meta, `fetchNextPage` / `hasNextPage` for `DataGridTable`'s
 * load-more.
 */
export function useQuerykitInfiniteList<TItem>({
  queryKey,
  fetchPage,
  enabled,
}: {
  queryKey: QueryKey;
  fetchPage: (page: number) => Promise<QuerykitPage<TItem>>;
  enabled: boolean;
}) {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    getNextPageParam: (lastPage) => (lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined),
    initialPageParam: 1,
    enabled,
  });

  const rows = useFlattenInfinitePages(query.data?.pages, (page) => page.items ?? []);

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.meta.total ?? 0,
  };
}
