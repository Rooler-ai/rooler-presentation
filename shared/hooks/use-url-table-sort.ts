"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { OnChangeFn, SortingState } from "@/shared/ui/data-grid-table";
import {
  paramToSorting,
  sortingToParam,
  type SortFieldMap,
} from "@/shared/ui/data-grid-table/server-sorting";
import { noteUrlWrite, queryForWrite } from "@/shared/lib/url-write";

/**
 * URL-synced server-side table sorting (mirror of `useUrlFilterRules`): the
 * query string stores backend field keys (`?sort=truck_number:asc`), so links
 * survive reloads/sharing and the value matches what the API receives.
 *
 * Returns TanStack-shaped state for `DataGridTable` (`sorting`,
 * `onSortingChange`) plus the serialized `sort` param for the list hook.
 */
export function useUrlTableSort(map: SortFieldMap, paramKey = "sort") {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const raw = searchParams.get(paramKey);
  const sorting = useMemo(() => paramToSorting(raw, map), [raw, map]);

  const onSortingChange: OnChangeFn<SortingState> = useCallback(
    (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater;
      const params = new URLSearchParams(queryForWrite(pathname, searchParams.toString()));
      const serialized = sortingToParam(next, map);
      if (serialized) params.set(paramKey, serialized);
      else params.delete(paramKey);
      const qs = params.toString();
      const href = qs ? `${pathname}?${qs}` : pathname;
      noteUrlWrite(href);
      router.replace(href, { scroll: false });
    },
    [sorting, searchParams, router, pathname, map, paramKey],
  );

  return { sorting, onSortingChange, sortParam: sortingToParam(sorting, map) };
}
