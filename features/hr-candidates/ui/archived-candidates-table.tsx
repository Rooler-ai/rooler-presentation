"use client";

import { useCallback, useMemo } from "react";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useShowCompanyColumn } from "@/shared/ui";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import { mergeFiltersJson, useQueryConfig } from "@/shared/ui/query-filters";

import { hrCandidatesApi } from "../api/requests";
import type { CandidatesFiltersState } from "../hooks/use-candidates-filters";
import { useInfiniteCandidatesQuery } from "../hooks/use-candidates-query";
import { ARCHIVED_DEFAULT_SORT, ARCHIVED_TAB_FILTER } from "../model/candidates-tabs";
import {
  ARCHIVED_SORT_FIELDS,
  ARCHIVED_SORT_FIELDS_MASKED,
  getArchivedColumns,
} from "./archived-columns";
import { CandidatesToolbarFilters } from "./candidates-toolbar";
import { useArchivedCaseActions } from "./use-archived-case-actions";

const PAGE_LIMIT = 50;

/**
 * Candidates › Archived: every archived case (`GET /hr/candidates` with
 * `archived_at` set, under the toolbar's search / recruiter / source), newest
 * archive first, with Re-engage, Restore, Snooze and Don't resurface per row.
 * A table only — the board never shows archived cases.
 */
export function ArchivedCandidatesTable({ filters }: { filters: CandidatesFiltersState }) {
  const { onOpenCandidate } = useEntityDetailUrlOpeners();
  const { data: queryConfig } = useQueryConfig("hr-candidates", hrCandidatesApi.queryConfig);
  // Without `drug_test:read` the reason doesn't sort: the raw value would unmask it.
  const sortFields = useCan(PERMISSIONS.DRUG_TEST_READ)
    ? ARCHIVED_SORT_FIELDS
    : ARCHIVED_SORT_FIELDS_MASKED;
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(sortFields);
  const showCompany = useShowCompanyColumn();
  const { actions, dialogs } = useArchivedCaseActions();

  const { rows, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteCandidatesQuery({
      search: filters.search,
      filters: mergeFiltersJson(ARCHIVED_TAB_FILTER, filters.filters),
      sort: sortParam || ARCHIVED_DEFAULT_SORT,
      limit: PAGE_LIMIT,
    });

  const columns = useMemo(
    () =>
      withServerSortability(
        getArchivedColumns({ onOpen: onOpenCandidate, actions, showCompany }),
        sortFields,
        queryConfig?.sortable,
      ),
    [onOpenCandidate, actions, showCompany, sortFields, queryConfig?.sortable],
  );

  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);

  return (
    <>
      <DataGridTable
        tableId="hr-candidates-archived"
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        hideViewOptions
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        serverSorting={{ sorting, onSortingChange }}
        estimatedRowHeight={60}
        isLoading={isLoading}
        fetchNextPage={loadMore}
        hasNextPage={Boolean(hasNextPage)}
        isFetchingNextPage={isFetchingNextPage}
        emptyState={
          <p className="py-4 text-[13px] text-label-secondary">
            {filters.isFiltered ? "No archived candidates match." : "No archived candidates."}
          </p>
        }
        renderToolbarRight={() => <CandidatesToolbarFilters filters={filters} />}
      />
      {dialogs}
    </>
  );
}
