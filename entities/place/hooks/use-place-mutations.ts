import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { placeApi } from "@/entities/place";
import { placeKeys } from "@/entities/place";
import type { PlaceCreate, PlaceUpdate } from "@/shared/api/generated/models";
import { entitySelectKeys } from "@/shared/ui/entity-select";

export function useCreatePlaceMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: PlaceCreate) => placeApi.createPlace(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: placeKeys.all(scopeKey) });
      /* Place pickers cache browse pages for 60s — a just-created place must
         show up in their dropdown lists immediately. */
      void queryClient.invalidateQueries({ queryKey: entitySelectKeys.byType(scopeKey, "place") });
    },
  });
}

export function useUpdatePlaceMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: PlaceUpdate }) =>
      placeApi.updatePlace(uuid, data),
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({ queryKey: placeKeys.all(scopeKey) });
      void queryClient.invalidateQueries({ queryKey: placeKeys.detail(scopeKey, variables.uuid) });
    },
  });
}
