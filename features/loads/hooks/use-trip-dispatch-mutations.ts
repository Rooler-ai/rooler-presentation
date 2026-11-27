"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useScopeKey } from "@/shared/tenancy";
import { getApiErrorMessage } from "@/shared/lib";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import { getLoadDetail } from "../api/loads";
import { loadsKeys } from "../api/query-keys";
import { makeTripActive, redirectDriver } from "../api/trip";

/**
 * Promote one of a driver's reserved loads to active. The endpoint is
 * trip-scoped, but callers only know the load (a board row has no trip uuid),
 * so this fetches the load detail first and reads `trip.uuid` off it.
 */
export function useMakeTripActiveMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: async (loadUuid: string) => {
      const load = await getLoadDetail(loadUuid);
      if (!load.trip) throw new Error("This load has no trip to promote yet.");
      return makeTripActive(load.trip.uuid);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      toast.success("Load promoted to current");
    },
    onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to promote the load")),
  });
}

interface RedirectDriverVars {
  driverUuid: string;
  fromLoadUuid: string;
  toLoadUuid: string;
  reason: string;
  forceAfterPickup?: boolean;
}

/**
 * Pull a driver off the load they're on and put them on another one —
 * closes the current trip (mileage intact) and dispatches the destination
 * trip in its place.
 */
export function useRedirectDriverMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({
      driverUuid,
      fromLoadUuid,
      toLoadUuid,
      reason,
      forceAfterPickup,
    }: RedirectDriverVars) =>
      redirectDriver(driverUuid, {
        from_load_uuid: fromLoadUuid,
        to_load_uuid: toLoadUuid,
        reason,
        force_after_pickup: forceAfterPickup,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      toast.success("Driver redirected");
    },
    // A pickup already completed on the current load answers 409 asking for
    // `force_after_pickup` — that sentence is written for the user.
    onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to redirect the driver")),
  });
}
