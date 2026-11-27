"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { patchListCache } from "@/shared/api/query-cache-mutators";
import { waypointsUpdateWaypointEndpoint } from "@/shared/api/generated/waypoints/waypoints";

import { liveBoardKeys } from "../api/query-keys";
import type { LiveBoardEntry } from "../model/types";

export interface SetManualEtaInput {
  /** The load the stop belongs to — its cached stop list is refreshed after the write. */
  loadUuid: string;
  waypointUuid: string;
  /** The stop's `pickup`/`dropoff` — the cell prints PU/DEL for the stop written to. */
  waypointType: string;
  /** Stop-local naive `YYYY-MM-DDTHH:MM:SS`; `null` clears that half. */
  start: string | null;
  end: string | null;
}

/**
 * The Appointment cell's manual ETA window (BAC-386): `PATCH /waypoints/{uuid}`
 * with both halves every time, so clearing one is an explicit `null` rather
 * than an omission the backend would ignore.
 *
 * The result is written into the cached row instead of refetching the board.
 * The board's payload carries `manual_eta_*` for the row's current stop only,
 * so a window saved on another stop, or on a load with no current stop yet,
 * lives in `manual_eta_stamp`, and a refetch would drop it. For the current
 * stop the row's `current_waypoint` is patched too, with the value the payload
 * itself carries, and the next `waypoint_eta_updated` tracking event about
 * that stop (it carries the window) replaces the stamp (`patchWaypointETAUpdated`).
 */
export function useSetManualEtaMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ waypointUuid, start, end }: SetManualEtaInput) =>
      waypointsUpdateWaypointEndpoint(waypointUuid, {
        manual_eta_start: start,
        manual_eta_end: end,
      }),
    onSuccess: (_data, { loadUuid, waypointUuid, waypointType, start, end }) => {
      /* The editor reads the stops (and their windows) from the load detail —
         refresh it so reopening shows what was just saved, on whichever stop. */
      void queryClient.invalidateQueries({
        queryKey: liveBoardKeys.loadWaypoints(scopeKey, loadUuid),
      });
      patchListCache<LiveBoardEntry>(
        queryClient,
        liveBoardKeys.all(scopeKey),
        (entry) => entry.load?.uuid === loadUuid,
        (entry) => ({
          ...entry,
          /* Stamped on the ROW, not only on its current stop: the window may
             belong to any stop of the load — or to a load with no current stop
             at all — and the column has to show what was just entered either
             way. Cleared back to null when both halves are cleared. */
          manual_eta_stamp:
            start || end
              ? {
                  waypoint_uuid: waypointUuid,
                  type: waypointType,
                  manual_eta_start: start,
                  manual_eta_end: end,
                }
              : null,
          /* Kept in sync too: the payload carries the current stop's window, so
             the row reads the same before and after the next refetch. */
          current_waypoint:
            entry.current_waypoint?.uuid === waypointUuid
              ? {
                  ...entry.current_waypoint,
                  manual_eta_start: start,
                  manual_eta_end: end,
                }
              : entry.current_waypoint,
        }),
      );
    },
  });
}
