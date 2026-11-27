"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { ediLoadApi } from "../api/load";
import { ediLoadKeys } from "../api/query-keys";

/** Every EDI event for one load, oldest first. */
export function useLoadEdiTimelineQuery(loadUuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: ediLoadKeys.timeline(scopeKey, loadUuid ?? ""),
    queryFn: () => ediLoadApi.getLoadEdiTimeline(loadUuid as string),
    enabled: Boolean(scopeKey && loadUuid),
  });
}
