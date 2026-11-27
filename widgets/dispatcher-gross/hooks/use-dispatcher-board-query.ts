"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { dispatcherGrossKeys } from "@/features/dispatchers";
import { grossBoardApi } from "@/features/gross-board/api/gross-board";

export interface DispatcherBoardQueryParams {
  dispatcherUuid: string;
  /** `YYYY-MM-DD`, inclusive — one week, or the whole month while searching. */
  start: string;
  end: string;
  /** Partial load number; the backend matches it across the range. */
  loadNumber?: string;
}

/**
 * The dispatcher's board rows for one range, through TanStack Query rather than
 * the gross-board Zustand store: that store keeps ONE board plus a persisted
 * dispatcher filter shared with Dispatch → Calendar, and `fetchGrossBoard`
 * overwrites `dispatcher_uuid` from it — so driving it from here would rewrite
 * the user's filter on the other page and the two boards would fight over the
 * same state.
 *
 * The list paginates over dispatch groups, not drivers, so one page holds the
 * dispatcher's whole roster — but the filter can still return a second group
 * (a team's, or the synthetic unassigned one), and `limit: 1` would silently
 * drop it along with its rows.
 */
export function useDispatcherBoardQuery({
  dispatcherUuid,
  start,
  end,
  loadNumber,
}: DispatcherBoardQueryParams) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: dispatcherGrossKeys.board(scopeKey, dispatcherUuid, [start, end, loadNumber ?? ""]),
    queryFn: () =>
      grossBoardApi.listGrossBoard({
        dispatcher_uuid: [dispatcherUuid],
        start_date: start,
        end_date: end,
        ...(loadNumber ? { load_number: loadNumber } : {}),
        page: 1,
        limit: 50,
      }),
    enabled: Boolean(scopeKey && dispatcherUuid),
  });
}
