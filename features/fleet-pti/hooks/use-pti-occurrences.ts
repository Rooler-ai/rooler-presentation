"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";

import { fleetPtiOccurrenceApi } from "../api/requests";
import { downloadPtiReport } from "../lib/download-pti-report";
import { fleetPtiKeys } from "../api/query-keys";
import type {
  FleetPtiListPtiOccurrencesParams,
  PTIOccurrenceListRead,
  PTIOccurrenceReview,
} from "../model/types";

const PAGE_SIZE = 25;

export function usePtiOccurrencesQuery(params: FleetPtiListPtiOccurrencesParams = {}) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetPtiKeys.occurrencesList(scopeKey, params),
    queryFn: () => fleetPtiOccurrenceApi.list(params),
    enabled: Boolean(scopeKey),
  });
}

export interface PtiOccurrencesFilters {
  status?: FleetPtiListPtiOccurrencesParams["status"];
  /** Scope to the occurrences one schedule generated — the schedule's page. */
  schedule_uuid?: string;
  driver_uuid?: string;
  /** Scope to one tractor's occurrences — the truck detail page's PTI tab. */
  truck_uuid?: string;
  /** Scope to one trailer's occurrences — the trailer detail page's PTI tab. */
  trailer_uuid?: string;
  due_date?: string;
}

/** Paged occurrences flattened for infinite scroll inside DataGridTable. */
export function useInfinitePtiOccurrencesQuery(filters: PtiOccurrencesFilters = {}) {
  const scopeKey = useScopeKey();

  const query = useInfiniteQuery({
    queryKey: fleetPtiKeys.occurrencesList(scopeKey, filters),
    queryFn: ({ pageParam = 1 }) =>
      fleetPtiOccurrenceApi.list({
        ...filters,
        page: pageParam as number,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (lastPage) => (lastPage.has_next ? (lastPage.page ?? 1) + 1 : undefined),
    initialPageParam: 1,
    enabled: Boolean(scopeKey),
  });

  const rows: PTIOccurrenceListRead[] = useFlattenInfinitePages(
    query.data?.pages,
    (p) => p.occurrences ?? [],
  );

  return {
    ...query,
    rows,
    total: query.data?.pages[0]?.total ?? rows.length,
  };
}

export function usePtiOccurrenceDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetPtiKeys.occurrenceDetail(scopeKey, uuid ?? "none"),
    queryFn: () => fleetPtiOccurrenceApi.get(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}

export function useReviewPtiOccurrenceMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: PTIOccurrenceReview }) =>
      fleetPtiOccurrenceApi.review(uuid, data),
    onSuccess: (_r, { uuid }) => {
      queryClient.invalidateQueries({ queryKey: fleetPtiKeys.occurrences(scopeKey) });
      queryClient.invalidateQueries({ queryKey: fleetPtiKeys.occurrenceDetail(scopeKey, uuid) });
    },
  });
}

/** Saves one inspection's PDF report under its own name — `isPending` while it renders. */
export function useDownloadPtiReportMutation() {
  return useMutation({ mutationFn: downloadPtiReport });
}

/**
 * Mints the occurrence's no-login link. The raw URL is only ever in this
 * response — the dialog holding it is the only place it's shown.
 */
export function useCreatePtiPublicLinkMutation() {
  return useMutation({
    mutationFn: (uuid: string) => fleetPtiOccurrenceApi.createPublicLink(uuid),
  });
}

/** Revokes the occurrence's live link — the old token stops working at once. */
export function useDeletePtiPublicLinkMutation() {
  return useMutation({
    mutationFn: (uuid: string) => fleetPtiOccurrenceApi.deletePublicLink(uuid),
  });
}

/** Queues the AI review again — refreshes both the detail panel and `ai_flagged` on the list. */
export function useRerunPtiAiReviewMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (uuid: string) => fleetPtiOccurrenceApi.rerunAiReview(uuid),
    onSuccess: (_r, uuid) => {
      queryClient.invalidateQueries({ queryKey: fleetPtiKeys.occurrences(scopeKey) });
      queryClient.invalidateQueries({ queryKey: fleetPtiKeys.occurrenceDetail(scopeKey, uuid) });
    },
  });
}
