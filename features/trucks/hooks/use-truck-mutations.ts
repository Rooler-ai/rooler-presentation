import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import {
  trucksCreateNewTruck,
  trucksDeleteTruckImage,
  trucksUpdateExistingTruck,
  trucksUploadTruckImage,
} from "@/shared/api/generated/trucks/trucks";
import { trucksKeys } from "../api/query-keys";
import type { TruckCreate, TruckUpdate } from "@/shared/api/generated/models";

export function useCreateTruckMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: TruckCreate) => trucksCreateNewTruck(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: trucksKeys.all(scopeKey) });
    },
  });
}

/**
 * Set or replace the truck's photo. One call — there is no "clear first": a new
 * file overwrites `image_url` directly, and the response is the whole updated
 * `TruckRead`, so it seeds the detail cache rather than only invalidating it.
 *
 * Do not downscale or compress before calling: the backend applies EXIF
 * orientation, resizes to 1600px on the longest edge and re-encodes as JPEG.
 */
export function useUploadTruckImageMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, image }: { uuid: string; image: Blob }) =>
      trucksUploadTruckImage(uuid, { image }),
    onSuccess: (truck, variables) => {
      queryClient.setQueryData(trucksKeys.detail(scopeKey, variables.uuid), truck);
      queryClient.invalidateQueries({ queryKey: trucksKeys.all(scopeKey) });
    },
  });
}

/** Remove the truck's photo — `image_url` becomes `null`. */
export function useDeleteTruckImageMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuid: string) => trucksDeleteTruckImage(uuid),
    onSuccess: (truck, uuid) => {
      queryClient.setQueryData(trucksKeys.detail(scopeKey, uuid), truck);
      queryClient.invalidateQueries({ queryKey: trucksKeys.all(scopeKey) });
    },
  });
}

export function useUpdateTruckMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: TruckUpdate }) =>
      trucksUpdateExistingTruck(uuid, data),
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: trucksKeys.all(scopeKey) });
      queryClient.invalidateQueries({
        queryKey: trucksKeys.detail(scopeKey, variables.uuid),
      });
    },
  });
}
