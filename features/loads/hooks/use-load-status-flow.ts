"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";
import { showComplianceWarnings } from "@/shared/ui";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useScopeKey } from "@/shared/tenancy";
import { getApiErrorMessage } from "@/shared/lib";
import { complianceWarningsOf } from "@/shared/lib/compliance-warnings";

import { createTrip, splitTrip, updateTrip, updateTripCrew } from "../api/trip";
import type { SplitTripRequest } from "../api/trip";
import { cloneLoad } from "../api/loads";
import { loadsKeys } from "../api/query-keys";
import type { Load, LoadTrip } from "../model/types";

/** Active-phase trip statuses the header's advance button can set. */
export type AdvanceTripStatus = "dispatched" | "enroute";

/**
 * Trips are one of the things a record lock freezes, and the 409 it answers
 * with carries a complete, user-showable sentence naming what is holding the
 * load and how to clear it. Read it off `detail` (which is where FastAPI puts
 * it) rather than the `message` this used to look for and never find.
 */
const apiMessage = getApiErrorMessage;

function secondaryDriverUuid(trip: LoadTrip): string | null {
  const primary = (trip.drivers.find((d) => d.is_primary) ?? trip.drivers[0])?.uuid ?? null;
  return trip.drivers.find((d) => d.uuid !== primary)?.uuid ?? null;
}

/**
 * "Assign driver" on a created load: crew-PUT on the existing trip (keeping
 * the secondary slot), or create the trip with the driver when the load has
 * none yet. Either way the trip lands on `assigned`, which drives the load's
 * effective status.
 */
export function useAssignDriverMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: async ({ load, driverUuid }: { load: Load; driverUuid: string }) => {
      const trip = load.trip;
      if (trip) {
        const crew = await updateTripCrew(trip.uuid, {
          primary_driver_uuid: driverUuid,
          secondary_driver_uuid: secondaryDriverUuid(trip),
        });
        if ((trip.trip_status ?? "created") !== "assigned") {
          await updateTrip(trip.uuid, { trip_status: "assigned" });
        }
        return complianceWarningsOf(crew);
      }
      const created = await createTrip({
        load_uuid: load.uuid,
        driver_uuid: driverUuid,
        trip_status: "assigned",
      });
      return complianceWarningsOf(created);
    },
    onSuccess: async (warnings, { load }) => {
      showComplianceWarnings(warnings);
      await queryClient.invalidateQueries({ queryKey: loadsKeys.detail(scopeKey, load.uuid) });
      queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      toast.success("Driver assigned");
    },
    onError: (error) => showErrorToast(apiMessage(error, "Failed to assign driver")),
  });
}

/** "Clone load" in the header overflow menu — copies the load, returns the copy. */
export function useCloneLoadMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ loadId }: { loadId: string }) => cloneLoad(loadId),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      toast.success(`Load cloned${created.load_number ? ` — ${created.load_number}` : ""}`);
    },
    onError: (error) => showErrorToast(apiMessage(error, "Failed to clone the load")),
  });
}

/**
 * Split-trip wizard save — ONE `POST /trips/{uuid}/split` request (BAC-293):
 * the payload carries the split point, location, gross override and the new
 * trip's crew/equipment; the backend inserts the drop/pickup pair, scopes the
 * old trip and assigns the new one atomically. Non-fatal backend notes come
 * back in `response.warnings`.
 */
export function useSplitTripMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      tripUuid,
      payload,
    }: {
      loadId: string;
      tripUuid: string;
      payload: SplitTripRequest;
    }) => splitTrip(tripUuid, payload),
    onSuccess: async (response, { loadId }) => {
      await queryClient.invalidateQueries({ queryKey: loadsKeys.detail(scopeKey, loadId) });
      queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      showComplianceWarnings(response);
      if (response.warnings?.length) {
        toast.warning(
          `Trip split, but: ${[...new Set(response.warnings)].join("; ")}. Edit the new trip to finish setup.`,
        );
      } else {
        toast.success("Trip split — a new trip continues the load");
      }
    },
    onError: (error) => showErrorToast(apiMessage(error, "Failed to split the trip")),
  });
}

/** Advance the active phase (assigned → dispatched → enroute) via the trip. */
export function useAdvanceTripStatusMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      tripUuid,
      status,
    }: {
      loadId: string;
      tripUuid: string;
      status: AdvanceTripStatus;
    }) => updateTrip(tripUuid, { trip_status: status }),
    onSuccess: async (_data, { loadId }) => {
      await queryClient.invalidateQueries({ queryKey: loadsKeys.detail(scopeKey, loadId) });
      queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      toast.success("Load status updated");
    },
    onError: (error) => showErrorToast(apiMessage(error, "Failed to update status")),
  });
}
