"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { getLoadSync, pushLoadToProvider } from "../api/loads";
import { loadsKeys } from "../api/query-keys";

/**
 * Where the load stands in every TMS that can receive it
 * (`GET /integrations/load-sync/loads/{uuid}`). Read only while the Sync dialog
 * is open — it is a per-provider status nobody else on the page shows.
 */
export const useLoadSyncQuery = (loadUuid: string, enabled: boolean) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: loadsKeys.sync(scopeKey, loadUuid),
    queryFn: () => getLoadSync(loadUuid),
    enabled: Boolean(scopeKey && loadUuid) && enabled,
  });
};

interface PushLoadVariables {
  providerKey: string;
  displayName: string;
}

/**
 * Create the load in one TMS (or retry a failed push). Idempotent server-side,
 * so a double click never sends it twice. The refusals are sentences for the
 * user — sync not enabled (404), provider not connected (409), a load that
 * can't be mapped (422), the provider rejecting it (502) — so the toast shows
 * the backend's own message.
 */
export function usePushLoadMutation(loadUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["loads", "sync", "push", loadUuid],
    mutationFn: ({ providerKey }: PushLoadVariables) => pushLoadToProvider(loadUuid, providerKey),
    onSuccess: (_response, { displayName }) => {
      toast.success(`Load sent to ${displayName}`);
    },
    onError: (error, { displayName }) =>
      showApiErrorToast(error, `Failed to send the load to ${displayName}.`),
    /* A failed push is recorded too (attempts / last_error), so the row is
       re-read either way. */
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: loadsKeys.sync(scopeKey, loadUuid) }),
  });
}
