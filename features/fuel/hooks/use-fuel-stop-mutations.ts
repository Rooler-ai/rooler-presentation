"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { fuelCreateStop, fuelGetFuelStop, fuelPatchStop } from "@/shared/api/generated/fuel/fuel";
import type { FuelStopCreate, FuelStopUpdate } from "@/shared/api/generated/models";

import { fuelKeys } from "../api/query-keys";

/** Fresh read for the edit form — the list row's `lat: 0` can't tell "unset". */
export function useFuelStopQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fuelKeys.detail(scopeKey, uuid ?? "none"),
    queryFn: () => fuelGetFuelStop(uuid as string),
    enabled: Boolean(uuid),
  });
}

const useInvalidateFuelStops = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: fuelKeys.all(scopeKey) });
};

/** Errors are handled by the dialog (409 gets a bespoke affordance, not a toast). */
export function useCreateFuelStopMutation() {
  const invalidate = useInvalidateFuelStops();
  return useMutation({
    mutationFn: (data: FuelStopCreate) => fuelCreateStop(data),
    onSuccess: invalidate,
  });
}

export function useUpdateFuelStopMutation() {
  const invalidate = useInvalidateFuelStops();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: FuelStopUpdate }) =>
      fuelPatchStop(uuid, data),
    onSuccess: invalidate,
  });
}
