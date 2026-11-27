import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { IftaDecalCreate } from "@/shared/api/generated/models";
import {
  trucksCreateIftaDecal,
  trucksDeleteIftaDecal,
  trucksListIftaDecals,
  trucksUpdateIftaDecal,
} from "@/shared/api/generated/trucks/trucks";

import { trucksKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/** A truck's IFTA decal records, newest year first (`truck:read`). Read while the dialog is open. */
export function useTruckIftaDecalsQuery(truckUuid: string, enabled = true) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: trucksKeys.iftaDecals(scopeKey, truckUuid),
    queryFn: () => trucksListIftaDecals(truckUuid),
    enabled: Boolean(scopeKey && truckUuid) && enabled,
  });
}

/**
 * Create / edit / delete one year's decals (`truck:update`). Each refreshes
 * the list and the overview, whose IFTA compliance row reads the same records.
 * Errors are the caller's to show (409 when the year already has a record —
 * the server's sentence says to edit that one instead).
 */
export function useTruckIftaDecalMutations(truckUuid: string) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: trucksKeys.iftaDecals(scopeKey, truckUuid) }),
      queryClient.invalidateQueries({ queryKey: trucksKeys.overview(scopeKey, truckUuid) }),
    ]);

  const create = useMutation({
    mutationFn: (body: IftaDecalCreate) => trucksCreateIftaDecal(truckUuid, body),
    onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: ({ decalUuid, body }: { decalUuid: string; body: IftaDecalCreate }) =>
      trucksUpdateIftaDecal(truckUuid, decalUuid, body),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (decalUuid: string) => trucksDeleteIftaDecal(truckUuid, decalUuid),
    onSuccess: refresh,
  });

  return { create, update, remove };
}
