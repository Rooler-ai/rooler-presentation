"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useIsFetching, useQueryClient, type QueryClient } from "@tanstack/react-query";

/**
 * Every analytics query key starts with this (the three `createQueryKeys("analytics")`
 * bases and the fuel / toll totals key), so it addresses the whole dashboard.
 */
const ANALYTICS_KEY_PREFIX = ["analytics"] as const;

const latestUpdatedAt = (queryClient: QueryClient): number | null => {
  let latest = 0;
  for (const query of queryClient.getQueryCache().findAll({ queryKey: ANALYTICS_KEY_PREFIX })) {
    latest = Math.max(latest, query.state.dataUpdatedAt);
  }
  return latest || null;
};

/**
 * When the dashboard's figures were last fetched, whether any of them is
 * being fetched now, and a way to fetch them all again. The stamp is the
 * newest `dataUpdatedAt` across the analytics cache — the page's reports
 * load independently, so "updated at" is the most recent of them.
 */
export function useAnalyticsFreshness(): {
  updatedAt: number | null;
  isFetching: boolean;
  refresh: () => void;
} {
  const queryClient = useQueryClient();
  const isFetching = useIsFetching({ queryKey: ANALYTICS_KEY_PREFIX }) > 0;

  const updatedAt = useSyncExternalStore(
    useCallback(
      (onChange: () => void) => queryClient.getQueryCache().subscribe(onChange),
      [queryClient],
    ),
    () => latestUpdatedAt(queryClient),
    () => null,
  );

  const refresh = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: ANALYTICS_KEY_PREFIX }),
    [queryClient],
  );

  return { updatedAt, isFetching, refresh };
}
