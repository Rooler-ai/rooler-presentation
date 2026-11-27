import { useMemo } from "react";
import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { liveBoardApi } from "../api/live-board";
import { LIVE_BOARD_FILTER_KEY_FIELDS, liveBoardKeys } from "../api/query-keys";
import type {
  AllowedDriverStatus,
  LiveBoardListParams,
  LiveBoardListResponse,
} from "@/features/live-board/model/types";
import { useScopeKey } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { mapLiveBoardListResponseToTableData } from "../model/mappers";
import { LIVE_BOARD_DEFAULT_LIMIT } from "../model/page-size";
import { useSyncEmailAttributesFromLiveBoard } from "./use-sync-email-attributes-from-live-board";

export interface LiveBoardQueryParams {
  page?: number;
  limit?: number;
  dispatcher_uuid?: string[];
}

export function useLiveBoardQuery(
  params: LiveBoardQueryParams = { page: 1, limit: LIVE_BOARD_DEFAULT_LIMIT },
) {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: liveBoardKeys.list(scopeKey, params),
    queryFn: (): Promise<LiveBoardListResponse> => liveBoardApi.listLiveBoard(params),
    enabled: Boolean(scopeKey),
  });

  const finitePagesForSync = useMemo(() => (query.data ? [query.data] : undefined), [query.data]);
  useSyncEmailAttributesFromLiveBoard(finitePagesForSync);

  const tableData = useMemo(
    () => (query.data ? mapLiveBoardListResponseToTableData(query.data) : undefined),
    [query.data],
  );

  return {
    ...query,
    data: tableData,
  };
}

export type InfiniteLiveBoardQueryParams = Omit<LiveBoardListParams, "page">;

/**
 * Canonical form of one array filter for the query key: sorted so selection
 * order never mints a new cache entry, and `undefined`/`[]` both collapse to
 * `""` so "no filter" and "cleared filter" hash identically.
 */
const normalizeFilterKey = (value?: string | string[] | boolean): string =>
  value === undefined || value === null || value === ""
    ? ""
    : Array.isArray(value)
      ? [...value].sort().join(",")
      : String(value);

export function useInfiniteLiveBoardQuery(params: InfiniteLiveBoardQueryParams = {}) {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? LIVE_BOARD_DEFAULT_LIMIT;
  // Fixed field order (LIVE_BOARD_FILTER_KEY_FIELDS — shared with the
  // realtime invalidator) keeps the composite key independent of how the
  // caller built the params object. UUIDs contain no ","/"|", so joiners are
  // safe.
  const filtersKey = LIVE_BOARD_FILTER_KEY_FIELDS.map((field) =>
    normalizeFilterKey(params[field] as string | string[] | boolean | undefined),
  ).join("|");

  const week =
    params.start_date && params.end_date ? `${params.start_date}:${params.end_date}` : "";

  const query = useInfiniteQuery({
    queryKey: liveBoardKeys.infinite(scopeKey, limit, filtersKey, week),
    queryFn: ({ pageParam }): Promise<LiveBoardListResponse> =>
      liveBoardApi.listLiveBoard({
        page: pageParam as number,
        limit,
        // Both or neither — the endpoint 422s on one.
        ...(week && { start_date: params.start_date, end_date: params.end_date }),
        dispatcher_uuid: params.dispatcher_uuid,
        team_uuid: params.team_uuid,
        driver_uuid: params.driver_uuid,
        truck_uuid: params.truck_uuid,
        trailer_uuid: params.trailer_uuid,
        broker_uuid: params.broker_uuid,
        // These three were dropped here: the panel offered them, the request
        // never carried them, and the cache key ignored them too.
        load_uuid: params.load_uuid,
        place_uuid: params.place_uuid,
        on_time: params.on_time,
        contract_type: params.contract_type,
        status: params.status,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.has_next ? lastPage.page + 1 : undefined),
    enabled: Boolean(scopeKey),
  });

  useSyncEmailAttributesFromLiveBoard(query.data?.pages);

  const dispatches = useFlattenInfinitePages(
    query.data?.pages,
    (page) => mapLiveBoardListResponseToTableData(page).dispatches,
  );

  const tableData = useMemo(() => {
    const pages = query.data?.pages;
    if (!pages?.length) return undefined;
    const lastPage = pages[pages.length - 1];
    if (!lastPage) return undefined;
    // Pagination comes straight off the page — running the full mapper here
    // re-mapped every row of the page A SECOND time per realtime patch, just
    // to throw the dispatches away.
    return {
      dispatches,
      pagination: {
        currentPage: lastPage.page,
        totalPages: lastPage.total_pages,
        hasNext: lastPage.has_next,
        /** Rows the whole filtered board holds — what a board export covers. */
        total: lastPage.total,
      },
    };
  }, [dispatches, query.data]);

  return {
    ...query,
    data: tableData,
  };
}

/** Мутация POST `live-board/change-status` (driver / trip по Swagger). */
export function useChangeLiveBoardStatusMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: async ({
      driver_uuid,
      new_status,
      load_uuid,
    }: {
      driver_uuid: string;
      new_status: AllowedDriverStatus;
      load_uuid?: string;
    }) => {
      const trimmedLoad = load_uuid?.trim();
      const response = await liveBoardApi.changeLiveBoardStatus({
        driver_uuid,
        new_status,
        ...(trimmedLoad ? { load_uuid: trimmedLoad } : {}),
      });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: liveBoardKeys.all(scopeKey) });
      queryClient.invalidateQueries({ queryKey: ["drivers", scopeKey] });
      queryClient.invalidateQueries({ queryKey: ["loads", scopeKey] });
    },
  });
}

/**
 * Move a load's current stop (Origin/Delivery column) — `PATCH /loads/{uuid}`
 * with the new `current_waypoint_uuid`.
 *
 * The board also learns about the move over the wire
 * (`load_current_waypoint_changed`), which patches the row's ETA / miles-left /
 * appointment in place. The invalidation here is the fallback for a dropped
 * socket, not the primary path — the cell shows its own optimistic value
 * meanwhile so the dropdown never snaps back while the round-trip is in flight.
 */
export function useSetCurrentWaypointMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ loadUuid, waypointUuid }: { loadUuid: string; waypointUuid: string }) =>
      liveBoardApi.setLoadCurrentWaypoint(loadUuid, waypointUuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: liveBoardKeys.all(scopeKey) });
    },
  });
}
