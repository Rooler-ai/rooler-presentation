import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import {
  trailersCreateNewTrailer,
  trailersDeleteTrailerImage,
  trailersUpdateExistingTrailer,
  trailersUploadTrailerImage,
} from "@/shared/api/generated/trailers/trailers";
import { trailersKeys } from "../api/query-keys";
import type { TrailerCreate, TrailerUpdate } from "@/shared/api/generated/models";

export function useCreateTrailerMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: TrailerCreate) => trailersCreateNewTrailer(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: trailersKeys.all(scopeKey) });
    },
  });
}

/**
 * Set or replace the trailer's photo. One call — there is no "clear first": a
 * new file overwrites `image_url` directly, and the response is the whole
 * updated `TrailerRead`, so it seeds the detail cache rather than only
 * invalidating it.
 *
 * Do not downscale or compress before calling: the backend applies EXIF
 * orientation, resizes to 1600px on the longest edge and re-encodes as JPEG.
 */
export function useUploadTrailerImageMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, image }: { uuid: string; image: Blob }) =>
      trailersUploadTrailerImage(uuid, { image }),
    onSuccess: (trailer, variables) => {
      queryClient.setQueryData(trailersKeys.detail(scopeKey, variables.uuid), trailer);
      queryClient.invalidateQueries({ queryKey: trailersKeys.all(scopeKey) });
    },
  });
}

/** Remove the trailer's photo — `image_url` becomes `null`. */
export function useDeleteTrailerImageMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (uuid: string) => trailersDeleteTrailerImage(uuid),
    onSuccess: (trailer, uuid) => {
      queryClient.setQueryData(trailersKeys.detail(scopeKey, uuid), trailer);
      queryClient.invalidateQueries({ queryKey: trailersKeys.all(scopeKey) });
    },
  });
}

export function useUpdateTrailerMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: TrailerUpdate }) =>
      trailersUpdateExistingTrailer(uuid, data),
    onSuccess: (_result, variables) => {
      queryClient.invalidateQueries({ queryKey: trailersKeys.all(scopeKey) });
      queryClient.invalidateQueries({
        queryKey: trailersKeys.detail(scopeKey, variables.uuid),
      });
    },
  });
}
