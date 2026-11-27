"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { getApiErrorMessage } from "@/shared/lib";

import { updateLoad } from "../api/loads";
import { loadsKeys } from "../api/query-keys";

interface UpdateLoadMetaVars {
  loadId: string;
  meta: Record<string, unknown>;
}

/**
 * Standalone PATCH for the load's "Additional information" rows. The panel is
 * always editable (like tags), so it saves itself instead of riding the
 * load-details edit-mode Save.
 */
export function useUpdateLoadMetaMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ loadId, meta }: UpdateLoadMetaVars) => updateLoad(loadId, { meta }),
    onSuccess: async (_data, { loadId }) => {
      await queryClient.invalidateQueries({ queryKey: loadsKeys.detail(scopeKey, loadId) });
      queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
    },
    // This is a `PATCH /loads/{uuid}` like any other, so a locked load refuses
    // it too — pass the server's explanation through instead of a flat failure.
    onError: (error) =>
      showErrorToast(getApiErrorMessage(error, "Failed to update additional information")),
  });
}
