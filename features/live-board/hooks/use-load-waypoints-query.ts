"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { loadsGetLoad } from "@/shared/api/generated/loads/loads";

import { liveBoardKeys } from "../api/query-keys";
import { shortAddressOf, type LoadWaypointOption } from "../model/load-waypoint-options";

/**
 * The load's stops, fetched only while the Appointment editor is open. The live
 * board's own `waypoints` carry no status and no manual window, so picking a
 * default — and seeding the fields when the dispatcher switches stops — needs
 * the load detail. Without it, opening the editor on a stop that already has a
 * window would show empty fields and Save would wipe it.
 */
export function useLoadWaypointsQuery(loadUuid: string, enabled: boolean) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: liveBoardKeys.loadWaypoints(scopeKey, loadUuid),
    enabled: enabled && Boolean(loadUuid),
    queryFn: () => loadsGetLoad(loadUuid),
    select: (load): LoadWaypointOption[] =>
      (load.waypoints ?? [])
        .map((waypoint) => ({
          uuid: waypoint.uuid,
          order: waypoint.order,
          type: waypoint.type ?? null,
          shortAddress: shortAddressOf(waypoint.place),
          isCompleted: waypoint.waypoint_status === "completed",
          isCurrent: waypoint.is_current ?? false,
          manualEtaStart: waypoint.manual_eta_start ?? null,
          manualEtaEnd: waypoint.manual_eta_end ?? null,
        }))
        .sort((a, b) => a.order - b.order),
  });
}
