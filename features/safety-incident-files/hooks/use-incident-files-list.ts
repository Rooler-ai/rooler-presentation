"use client";

import { useMemo } from "react";
import { keepPreviousData } from "@tanstack/react-query";

import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import {
  claimsIncidentFilesQueryConfig,
  claimsListIncidentFiles,
} from "@/shared/api/generated/claims/claims";
import type { ClaimsListIncidentFilesParams } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { useQueryConfig } from "@/shared/ui/query-filters";

import { incidentFileListKeys } from "../api/incident-file-list-keys";

/** Rows per page of Safety › Incident files. */
export const INCIDENT_FILES_PAGE_SIZE = 25;

/** `GET /safety/incident-files/query-config` — the filter panel, sortable and search fields. */
export const useIncidentFilesQueryConfig = () =>
  useQueryConfig("incident-files", claimsIncidentFilesQueryConfig);

/**
 * `GET /safety/incident-files` (claim:read), paged as the grid scrolls. No
 * `sort` unless a header asks: the server's own order is newest incident first,
 * undated files last. Blank `search` / `filters` stay off the request.
 */
export function useIncidentFilesListQuery({
  state,
  sort,
  search,
  filters,
}: Pick<ClaimsListIncidentFilesParams, "state" | "sort" | "search" | "filters">) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  const params = useMemo<ClaimsListIncidentFilesParams>(
    () => ({
      limit: INCIDENT_FILES_PAGE_SIZE,
      ...(state ? { state } : {}),
      ...(sort ? { sort } : {}),
      ...(search ? { search } : {}),
      ...(filters ? { filters } : {}),
    }),
    [state, sort, search, filters],
  );
  return useInfiniteListQuery({
    queryKey: incidentFileListKeys.list(scopeKey, params),
    queryFn: (page) => claimsListIncidentFiles({ ...params, page }),
    enabled: Boolean(scopeKey) && canRead,
    placeholderData: keepPreviousData,
  });
}
