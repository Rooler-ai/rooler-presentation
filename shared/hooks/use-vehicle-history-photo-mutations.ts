import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";

import type {
  PageVehicleAssignmentRead,
  VehicleAssignmentRead,
  VehiclePhotoStage,
} from "@/shared/api/generated/models";
import {
  vehicleHistoryDeleteVehicleHistoryPhoto,
  vehicleHistoryUploadVehicleHistoryPhotos,
} from "@/shared/api/generated/vehicle-history/vehicle-history";

/**
 * Both photo endpoints answer with the full updated episode, so instead of
 * refetching the history list we swap that episode into every cached
 * vehicle-history page of the vehicle (a tab's limit-50 query and the
 * sidebar-sized default live under the same prefix).
 *
 * The prefix is passed in rather than derived: the endpoints are keyed by the
 * episode, not the vehicle, so the same pair serves trucks and trailers — only
 * the cache they seed differs.
 */
function useSeedEpisode(historyKey: QueryKey) {
  const queryClient = useQueryClient();

  return (episode: VehicleAssignmentRead) => {
    queryClient.setQueriesData<PageVehicleAssignmentRead>(
      { queryKey: historyKey },
      (page) =>
        page && {
          ...page,
          items: page.items?.map((item) => (item.uuid === episode.uuid ? episode : item)),
        },
    );
  };
}

/**
 * Add one pickup/drop-off condition photo to an assignment episode. Additive;
 * the endpoint takes `images[]` (spec renamed to plural) — the UI still adds
 * one file per call.
 */
export function useUploadVehicleHistoryPhotoMutation(historyKey: QueryKey) {
  const seedEpisode = useSeedEpisode(historyKey);

  return useMutation({
    mutationFn: ({
      historyUuid,
      stage,
      image,
    }: {
      historyUuid: string;
      stage: VehiclePhotoStage;
      image: Blob;
    }) => vehicleHistoryUploadVehicleHistoryPhotos(historyUuid, stage, { images: [image] }),
    onSuccess: seedEpisode,
  });
}

/** Remove one pickup/drop-off photo from an assignment episode. */
export function useDeleteVehicleHistoryPhotoMutation(historyKey: QueryKey) {
  const seedEpisode = useSeedEpisode(historyKey);

  return useMutation({
    mutationFn: ({ historyUuid, photoUuid }: { historyUuid: string; photoUuid: string }) =>
      vehicleHistoryDeleteVehicleHistoryPhoto(historyUuid, photoUuid),
    onSuccess: seedEpisode,
  });
}
