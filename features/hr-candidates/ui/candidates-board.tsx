"use client";

import React, { useCallback, useMemo } from "react";

import { DataGridTable } from "@/shared/ui/data-grid-table";
import { withServerSortability } from "@/shared/ui/data-grid-table/server-sorting";
import { useQueryConfig } from "@/shared/ui/query-filters";
import { useUrlTableSort } from "@/shared/hooks/use-url-table-sort";
import { useUrlParam } from "@/shared/hooks/use-url-param";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { hrCandidatesApi } from "../api/requests";
import { useCandidatesFilters } from "../hooks/use-candidates-filters";
import { useInfiniteCandidatesQuery } from "../hooks/use-candidates-query";
import { useCandidatesBoardRealtime } from "../realtime/use-candidates-board-realtime";
import type { CandidatesTab } from "../model/candidates-tabs";
import { ArchivedCandidatesTable } from "./archived-candidates-table";
import { useCandidateRowActions } from "./candidate-row-menu";
import { CANDIDATE_SORT_FIELDS, getCandidateColumns } from "./columns";
import { CandidatesKanban } from "./candidates-kanban";
import { CandidatesKpiStrip } from "./candidates-kpi-strip";
import { CandidatesToolbarFilters, CandidatesViewToggle } from "./candidates-toolbar";

const VIEW_PARAM = "view";

/** The table's page size (the list default). */
const TABLE_PAGE_LIMIT = 50;

/**
 * The HR Candidates board (Figma qACvR0s9rEd08qvY9jio0m): the KPI strip, then
 * one section with the toolbar (view toggle · search · recruiter · source) over
 * two views of the same list:
 *
 *  - **Table** (default) — DataGridTable with server sort and infinite scroll.
 *  - **Kanban** — one column per pipeline stage, from `GET /hr/candidates/board`
 *    under the same search and filters (`CandidatesKanban`).
 *
 * The view is mirrored to `?view=kanban`, the toolbar filters to `?q=`,
 * `?recruiter=`, `?source=` — refreshes and shared URLs keep them. The
 * "+ Add candidates" CTA lives in the page header (`CandidatesAddMenu`).
 *
 * `tab="archived"` (the page's `?tab=archived`) is the Archived tab instead:
 * one table of archived cases under the same toolbar filters, with their
 * actions (`ArchivedCandidatesTable`); `?view=kanban` doesn't apply there.
 */
export function CandidatesBoard({ tab = "all" }: { tab?: CandidatesTab }) {
  const isArchivedTab = tab === "archived";
  // `?from=` carries this board's URL (view, filters) so the detail page's
  // back arrow returns here — the same contract as the driver / vendor pages.
  const { onOpenCandidate: openCandidate } = useEntityDetailUrlOpeners();

  const [viewParam, setViewParam] = useUrlParam(VIEW_PARAM);
  const isKanban = viewParam === "kanban" && !isArchivedTab;

  // Stable, so the memoized toggle doesn't re-render with every kanban drag.
  const setView = useCallback(
    (next: "table" | "kanban") => {
      setViewParam(next === "kanban" ? "kanban" : null);
    },
    [setViewParam],
  );

  // ── Sort + toolbar filters ─────────────────────────────────────────────────
  const { data: queryConfig } = useQueryConfig("hr-candidates", hrCandidatesApi.queryConfig);
  const { sorting, onSortingChange, sortParam } = useUrlTableSort(CANDIDATE_SORT_FIELDS);
  const filters = useCandidatesFilters();

  const canUpdate = useCan(PERMISSIONS.CANDIDATE_UPDATE);
  // A row's ⋯ → AI call / Withdraw / Reject, as on a board card.
  const rowActions = useCandidateRowActions();

  // Another member's write refreshes the board, the table and the tiles (BAC-524 §7).
  useCandidatesBoardRealtime();

  // ── Data ───────────────────────────────────────────────────────────────────
  // The table's pages. The kanban reads the board in one request of its own,
  // so the list stays idle there.
  const { rows, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteCandidatesQuery({
      search: filters.search,
      filters: filters.filters,
      sort: sortParam,
      limit: TABLE_PAGE_LIMIT,
      enabled: !isKanban && !isArchivedTab,
    });

  const columns = useMemo(
    () =>
      withServerSortability(
        getCandidateColumns({
          onOpen: openCandidate,
          canUpdate,
          onArchive: rowActions.onArchive,
          onAiCall: rowActions.onAiCall,
        }),
        CANDIDATE_SORT_FIELDS,
        queryConfig?.sortable,
      ),
    // openCandidate is left out on purpose: columns only depend on the action
    // SHAPE — wrap once and rely on the closure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [queryConfig?.sortable, canUpdate, rowActions.onArchive, rowActions.onAiCall],
  );

  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      {/* The tiles count what the toolbar shows: same search and filters as the list. */}
      <CandidatesKpiStrip search={filters.search} filters={filters.filters} />

      {/* The section's 12px inset; the toolbar's own 12px row padding is its top. */}
      <div className="flex min-h-0 flex-1 flex-col bg-surface px-3 pb-3">
        {isArchivedTab ? (
          <ArchivedCandidatesTable filters={filters} />
        ) : (
          <DataGridTable
            tableId="hr-candidates-board"
            toolbarVariant="bar"
            compactLayout
            flushToolbar
            // The design has no table-settings gear on this board.
            hideViewOptions
            columns={columns}
            data={rows}
            getRowId={(row) => row.id}
            serverSorting={{ sorting, onSortingChange }}
            enableUserColumnPinLeft
            enableSelection
            estimatedRowHeight={60}
            isLoading={isLoading}
            fetchNextPage={loadMore}
            hasNextPage={Boolean(hasNextPage)}
            isFetchingNextPage={isFetchingNextPage}
            emptyState={
              filters.isFiltered ? (
                <p className="py-4 text-[13px] text-label-secondary">No candidates match.</p>
              ) : undefined
            }
            renderToolbarLeft={() => (
              <CandidatesViewToggle isKanban={isKanban} onChange={setView} />
            )}
            renderToolbarRight={() => <CandidatesToolbarFilters filters={filters} />}
            bodyOverride={
              isKanban ? (
                <CandidatesKanban
                  search={filters.search}
                  filters={filters.filters}
                  onOpen={openCandidate}
                />
              ) : undefined
            }
          />
        )}
      </div>
      {/* The table rows' dialogs; the kanban keeps its own. */}
      {rowActions.dialogs}
    </div>
  );
}

export default React.memo(CandidatesBoard);
