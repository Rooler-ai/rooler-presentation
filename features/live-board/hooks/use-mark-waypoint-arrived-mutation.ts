"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { patchListCache } from "@/shared/api/query-cache-mutators";
import { waypointsUpdateWaypointEndpoint } from "@/shared/api/generated/waypoints/waypoints";

import { liveBoardKeys } from "../api/query-keys";
import type { LiveBoardEntry } from "../model/types";

export interface MarkWaypointArrivedInput {
  /** The load the stop belongs to — its cached stop list is refreshed after the write. */
  loadUuid: string;
  waypointUuid: string;
}

/**
 * "The driver is at the stop", set from the Appointment editor: `PATCH
 * /waypoints/{uuid}` with `waypoint_status: "arrived"`, which is what turns the
 * column into `AT PU` / `AT DEL` — the mapper prints that label whenever the
 * current stop reads `arrived`, so no new field is involved.
 *
 * The same fact the driver's check-in records from the mobile app, entered by
 * the updater for the drivers who never press it. Whether the transition is
 * allowed from the stop's current state is the backend's rule (the mobile
 * check-in 400s from `pending`), so nothing is pre-judged here — a refusal
 * comes back as a message the caller shows.
 */
export function useMarkWaypointArrivedMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ waypointUuid }: MarkWaypointArrivedInput) =>
      waypointsUpdateWaypointEndpoint(waypointUuid, { waypoint_status: "arrived" }),
    onSuccess: (_data, { loadUuid, waypointUuid }) => {
      /* The editor reads the stops and their statuses from the load detail —
         refresh it so reopening shows the stop as arrived. */
      void queryClient.invalidateQueries({
        queryKey: liveBoardKeys.loadWaypoints(scopeKey, loadUuid),
      });
      /* Patched rather than invalidated, so the column reads AT PU on the click
         instead of on the next board refetch. Only the row's CURRENT stop
         carries the label, so a write to any other stop of the load leaves the
         cell alone — as it should. */
      patchListCache<LiveBoardEntry>(
        queryClient,
        liveBoardKeys.all(scopeKey),
        (entry) => entry.load?.uuid === loadUuid,
        (entry) => ({
          ...entry,
          current_waypoint:
            entry.current_waypoint?.uuid === waypointUuid
              ? { ...entry.current_waypoint, status: "arrived" }
              : entry.current_waypoint,
        }),
      );
    },
  });
}
