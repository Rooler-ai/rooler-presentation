"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";
import { showComplianceWarnings } from "@/shared/ui";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useScopeKey } from "@/shared/tenancy";
import { getApiErrorMessage } from "@/shared/lib";
import { complianceWarningsOf, type ComplianceWarning } from "@/shared/lib/compliance-warnings";
import type { TripAssignmentType } from "@/shared/api/generated/models";

import { changeLoadStatus, updateLoad } from "../api/loads";
import { loadsKeys } from "../api/query-keys";
import {
  assignTrip,
  unassignTrip,
  updateTrip,
  updateTripCrew,
  type UpdateTripCrewRequest,
  type UpdateTripRequest,
} from "../api/trip";
import { updateWaypoint, type UpdateWaypointRequest } from "../api/waypoints";
import type { ChangeStatusValue, UpdateLoadRequest } from "../model/types";

export interface TripChanges {
  tripUuid: string;
  /** Whole-crew PUT (BAC-278) — both slots, null = empty. Null when the crew is unchanged. */
  crew: UpdateTripCrewRequest | null;
  unassign: TripAssignmentType[];
  assign: { type: TripAssignmentType; uuid: string }[];
  patch: UpdateTripRequest;
}

export function hasTripChanges(changes: TripChanges): boolean {
  return (
    changes.crew !== null ||
    changes.unassign.length > 0 ||
    changes.assign.length > 0 ||
    Object.keys(changes.patch).length > 0
  );
}

export interface WaypointPatch {
  waypointUuid: string;
  patch: UpdateWaypointRequest;
}

interface SaveLoadDetailsVars {
  loadId: string;
  loadData: UpdateLoadRequest;
  /** One entry per trip the user actually changed — any tab, not just the current trip. */
  trips: TripChanges[];
  waypoints: WaypointPatch[];
  status: ChangeStatusValue | null;
}

/**
 * One Save for the whole load-details edit mode. The load PATCH covers the
 * load fields; drivers go through the whole-crew PUT (BAC-278), truck/trailer
 * through the assign/unassign endpoints and the miles through the trip PATCH.
 */
export function useSaveLoadDetailsMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: async ({ loadId, loadData, trips, waypoints, status }: SaveLoadDetailsVars) => {
      let crewChanges: string[] = [];
      // Dispatch guard, enforcement off: every crew / assign response may name who'd be blocked.
      const complianceWarnings: ComplianceWarning[] = [];
      for (const { waypointUuid, patch } of waypoints) {
        await updateWaypoint(waypointUuid, patch);
      }
      for (const trip of trips) {
        if (trip.crew) {
          const crewResponse = await updateTripCrew(trip.tripUuid, trip.crew);
          crewChanges = [...crewChanges, ...(crewResponse.changes ?? [])];
          complianceWarnings.push(...complianceWarningsOf(crewResponse));
        }
        for (const type of trip.unassign) {
          await unassignTrip(trip.tripUuid, { assignment_type: type });
        }
        for (const { type, uuid } of trip.assign) {
          const assigned = await assignTrip(trip.tripUuid, {
            assignment_type: type,
            resource_uuid: uuid,
          });
          complianceWarnings.push(...complianceWarningsOf(assigned));
        }
        if (Object.keys(trip.patch).length) {
          await updateTrip(trip.tripUuid, trip.patch);
        }
      }
      if (Object.keys(loadData).length) {
        await updateLoad(loadId, loadData);
      }
      // Status change goes last: the field updates must land while the load is still active.
      if (status) {
        await changeLoadStatus(loadId, { status });
      }
      return { crewChanges, complianceWarnings };
    },
    onSuccess: async ({ crewChanges, complianceWarnings }, { loadId }) => {
      showComplianceWarnings(complianceWarnings);
      // The detail refetch also re-pulls `financials` — a primary-driver change
      // recomputes deadhead miles server-side, so driver pay may have moved.
      await queryClient.invalidateQueries({ queryKey: loadsKeys.detail(scopeKey, loadId) });
      queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      toast.success("Load updated", {
        description: crewChanges.length ? crewChanges.join(" · ") : undefined,
      });
    },
    // Save fans out over load, trip and waypoint writes — every one of which a
    // record lock refuses. The 409 names the invoice / settlement holding it.
    // The writes are separate requests, so a refusal in the middle leaves the
    // earlier ones applied: the page must show what the server now holds, not
    // the copy from before Save. (The forms keep what was typed, and Save
    // diffs against the load as it was when Edit was pressed.)
    onError: (error, { loadId }) => {
      showErrorToast(getApiErrorMessage(error, "Failed to update load"));
      void queryClient.invalidateQueries({ queryKey: loadsKeys.detail(scopeKey, loadId) });
    },
  });
}
