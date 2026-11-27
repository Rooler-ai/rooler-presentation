"use client";

import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import {
  safetyTicketsCitationsQueryConfig,
  safetyTicketsGetCitation,
  safetyTicketsListCitations,
} from "@/shared/api/generated/safety-tickets/safety-tickets";
import type { SafetyTicketsListCitationsParams } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { citationKeys } from "../api/citation-keys";

/** Rows per page of the tickets grid. */
export const CITATIONS_PAGE_SIZE = 25;

/** `GET /safety/citations/query-config` — the list's sortable, searchable and filterable fields. */
export const useCitationsQueryConfig = () =>
  useQueryConfig("safety-citations", safetyTicketsCitationsQueryConfig);

/**
 * `GET /safety/citations` — the grid's pages as it scrolls. Newest offense
 * first unless a header sorts it; blank `search` / `filters` stay off the
 * request.
 */
export function useCitationsListQuery({
  sort,
  search,
  filters,
}: Pick<SafetyTicketsListCitationsParams, "sort" | "search" | "filters">) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CITATION_READ);
  const params = useMemo<Omit<SafetyTicketsListCitationsParams, "page">>(
    () => ({
      limit: CITATIONS_PAGE_SIZE,
      sort: sort ?? "issued_on:desc",
      ...(search ? { search } : {}),
      ...(filters ? { filters } : {}),
    }),
    [sort, search, filters],
  );
  return useInfiniteListQuery({
    queryKey: citationKeys.list(scopeKey, params),
    queryFn: (page) => safetyTicketsListCitations({ ...params, page }),
    enabled: Boolean(scopeKey) && canRead,
    placeholderData: keepPreviousData,
  });
}

/** `GET /safety/citations/{uuid}` — one ticket, with its `actions[]`. */
export function useCitationQuery(uuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CITATION_READ);
  return useQuery({
    queryKey: citationKeys.detail(scopeKey, uuid),
    queryFn: () => safetyTicketsGetCitation(uuid),
    enabled: Boolean(scopeKey) && canRead && Boolean(uuid),
  });
}
