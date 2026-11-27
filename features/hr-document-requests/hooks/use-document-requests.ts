"use client";

import { useEffect } from "react";
import { keepPreviousData, useMutation, useQueries, useQueryClient } from "@tanstack/react-query";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import {
  hrHiringDocumentsCancelDocumentRequest,
  hrHiringDocumentsListCompanyDocumentRequests,
} from "@/shared/api/generated/hr-hiring-documents/hr-hiring-documents";
import type { CompanyDocumentRequestRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { mergeFiltersJson } from "@/shared/ui/query-filters";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import { showApiErrorToast } from "@/shared/ui";

import { hrDocumentRequestsKeys } from "../api/query-keys";
import { documentRequestsTabFilter } from "../lib/document-requests";
import { DOCUMENT_REQUESTS_TABS, type DocumentRequestsTab } from "../model/status";
import { useScopeKey } from "@/shared/tenancy";

export interface DocumentRequestsListParams {
  filters?: string;
  search?: string;
  sort?: string;
}

const PAGE_SIZE = 50;

/** Every case's document requests (`GET /hr/hiring/document-requests`, `hiring_case:read`). */
export function useDocumentRequestsQuery(params: DocumentRequestsListParams) {
  const scopeKey = useScopeKey();
  return useInfiniteListQuery({
    queryKey: hrDocumentRequestsKeys.list(scopeKey, params),
    queryFn: (page) =>
      hrHiringDocumentsListCompanyDocumentRequests({ ...params, page, limit: PAGE_SIZE }),
    mapPage: (p): CompanyDocumentRequestRead[] => p.items ?? [],
    enabled: Boolean(scopeKey),
  });
}

/**
 * Tab badges: one `limit=1` read per tab over the board's panel filters and search
 * (the list has no summary route), so every tab keeps its count while another is open.
 */
export function useDocumentRequestsTabCounts({
  filters,
  search,
}: Omit<DocumentRequestsListParams, "sort">): Partial<Record<DocumentRequestsTab, number>> {
  const scopeKey = useScopeKey();
  const results = useQueries({
    queries: DOCUMENT_REQUESTS_TABS.map((tab) => {
      const params = {
        filters: mergeFiltersJson(documentRequestsTabFilter(tab.value), filters),
        search,
      };
      return {
        queryKey: hrDocumentRequestsKeys.count(scopeKey, params),
        queryFn: () =>
          hrHiringDocumentsListCompanyDocumentRequests({ ...params, page: 1, limit: 1 }),
        enabled: Boolean(scopeKey),
        placeholderData: keepPreviousData,
      };
    }),
  });
  const counts: Partial<Record<DocumentRequestsTab, number>> = {};
  DOCUMENT_REQUESTS_TABS.forEach((tab, index) => {
    const total = results[index]?.data?.meta.total;
    if (typeof total === "number") counts[tab.value] = total;
  });
  return counts;
}

/** Cancel an open request (`POST /hr/hiring/document-requests/{uuid}/cancel`, `hiring_case:update`). */
export function useCancelDocumentRequestMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["hr-document-requests", "cancel"],
    mutationFn: (requestUuid: string) => hrHiringDocumentsCancelDocumentRequest(requestUuid),
    onSuccess: () =>
      void queryClient
        .invalidateQueries({ queryKey: hrDocumentRequestsKeys.all(scopeKey) })
        .catch(logger.captureException),
    onError: (error) => showApiErrorToast(error, "Could not cancel the request."),
  });
}

const SETTLE_MS = 300;

/**
 * `hiring.changed` (entity `hiring_document_request`, or a bulk change) refetches the
 * board — an upload through the public link, a reminder job, a teammate's cancel.
 */
export function useDocumentRequestsRealtime(): void {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!scopeKey) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unbind = realtimeEventBus.onHiring("hiring.changed", (_qc, _companyId, signal) => {
      if (signal.entity !== "hiring_document_request" && signal.kind !== "hiring.bulk_changed") {
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        void queryClient
          .invalidateQueries({ queryKey: hrDocumentRequestsKeys.all(scopeKey) })
          .catch(logger.captureException);
      }, SETTLE_MS);
    });
    return () => {
      unbind();
      clearTimeout(timer);
    };
  }, [scopeKey, queryClient]);
}
