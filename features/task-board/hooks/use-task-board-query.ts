"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { TaskBoardRead } from "@/shared/api/generated/models";

import { taskBoardApi } from "../api/task-board";
import { taskBoardKeys } from "../api/query-keys";
import { scopeParams, type TaskBoardScope } from "../model/scope";

/**
 * The board has no realtime events (v1), so a colleague's change shows on the
 * next read: after every write of our own, when the window gets focus back, and
 * on a refetch once the data is this old.
 */
export const BOARD_STALE_MS = 15_000;

/* The API's order is the board's; sorted anyway so a cached optimistic reorder
   and the server never disagree on what `position` means. */
const selectBoard = (board: TaskBoardRead): TaskBoardRead => ({
  ...board,
  columns: [...board.columns].sort((a, b) => a.position - b.position),
});

/**
 * The board's header: its columns, left to right, each with the number of cards
 * it holds under `scope` (`GET /task-board`). The first call for a company
 * creates its default columns. The columns stay on screen while another scope
 * loads, so switching a tab or typing a search never blanks the board.
 */
export function useTaskBoardQuery(scope: TaskBoardScope) {
  // One board per organization: no company to name. The counts follow the selection
  // (organization-wide cards plus the selected companies' ones), so the key does too.
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: taskBoardKeys.board(scopeKey, scope),
    queryFn: () => taskBoardApi.getBoard(scopeParams(scope)),
    select: selectBoard,
    enabled: Boolean(scopeKey),
    placeholderData: keepPreviousData,
    staleTime: BOARD_STALE_MS,
    refetchOnWindowFocus: true,
  });
}
