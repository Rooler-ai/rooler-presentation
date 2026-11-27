"use client";

import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { HiringStage } from "@/entities/hr-pipeline";

import { hrCandidatesApi } from "../api/requests";
import { hrCandidatesKeys } from "../api/query-keys";
import { mapApiCandidateToRow, type CandidateRow } from "../model/candidate-row";

export interface CandidatesBoardParams {
  /** The toolbar's search (debounced). */
  search?: string;
  /** The toolbar's recruiter / source filters, as the list's `filters` JSON. */
  filters?: string;
}

/** One kanban column as the board sends it, its cards ready for the card. */
export interface CandidatesBoardColumn {
  stage: HiringStage;
  /** The server's column title ("Lead", …, "Hired"). */
  label: string;
  /** The column's total under the filters. */
  count: number;
  /** The column's candidates past the stage's time limit, counted over the whole column. */
  overLimitCount: number;
  rows: CandidateRow[];
  /**
   * Lead only: archived people whose eligible-again date came (oldest first),
   * pinned above the column's cards — not cards of the column. Empty elsewhere.
   */
  eligibleAgain: CandidateRow[];
}

/**
 * `GET /hr/candidates/board` (BAC-524, BAC-539) — the kanban in one read: the
 * six fixed hiring stages in board order with their cards under the toolbar's
 * search and filters, the column's total and its over-limit count. Every card
 * comes (no cap); Hired shows hired cases for the company's
 * `hired_visible_days`, and archived cases are never on the board — the table
 * still lists them. Under the hr-candidates
 * root, so every candidate write refreshes it; the previous board stays up
 * while a filter change refetches.
 */
export function useCandidatesBoardQuery({ search, filters }: CandidatesBoardParams = {}) {
  const scopeKey = useScopeKey();
  const params = { search: search || undefined, filters: filters || undefined };
  const query = useQuery({
    queryKey: hrCandidatesKeys.board(scopeKey, params),
    queryFn: () => hrCandidatesApi.board(params),
    enabled: Boolean(scopeKey),
    placeholderData: keepPreviousData,
    // The clock moves `over_time_limit` and some viewers get no realtime signal
    // (`useCandidatesBoardRealtime`): a stale read refetches when the window regains focus.
    refetchOnWindowFocus: true,
  });

  const columns = useMemo<CandidatesBoardColumn[]>(
    () =>
      (query.data?.columns ?? []).map((column) => ({
        stage: column.stage,
        label: column.label,
        count: column.count,
        overLimitCount: column.over_limit_count ?? 0,
        rows: (column.candidates ?? []).map(mapApiCandidateToRow),
        eligibleAgain: (column.eligible_again ?? []).map(mapApiCandidateToRow),
      })),
    [query.data],
  );

  return { ...query, columns };
}
