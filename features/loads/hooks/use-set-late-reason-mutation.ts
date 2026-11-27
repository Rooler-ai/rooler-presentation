"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { WaypointLateReasonUpdate } from "@/shared/api/generated/models";
import { waypointsSetWaypointLateReasonEndpoint } from "@/shared/api/generated/waypoints/waypoints";
import { useScopeKey } from "@/shared/tenancy";

import { loadsKeys } from "../api/query-keys";

type SetLateReasonVars = {
  loadId: string;
  waypointUuid: string;
  body: WaypointLateReasonUpdate;
};

/**
 * Set or clear a stop's late reason — `PATCH /waypoints/{uuid}/late-reason`
 * (`trip:dispatch`; 422 before the stop has an arrival). On success the load
 * detail refetches, so the stop shows the saved reason. No `onError`: the dialog
 * shows the failure itself.
 */
export function useSetLateReasonMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationKey: ["loads", "waypoint", "late-reason"],
    mutationFn: ({ waypointUuid, body }: SetLateReasonVars) =>
      waypointsSetWaypointLateReasonEndpoint(waypointUuid, body),
    onSuccess: (_read, { loadId }) =>
      queryClient.invalidateQueries({
        queryKey: loadsKeys.detail(scopeKey, loadId),
        exact: true,
      }),
  });
}
