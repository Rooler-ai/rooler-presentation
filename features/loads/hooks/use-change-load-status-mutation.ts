"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useScopeKey } from "@/shared/tenancy";
import { getApiErrorMessage } from "@/shared/lib";

import { changeLoadStatus } from "../api/loads";
import { loadsKeys } from "../api/query-keys";
import type { ChangeStatusValue } from "../model/types";

interface ChangeLoadStatusVars {
  loadId: string;
  status: ChangeStatusValue;
}

/**
 * Standalone status transition for the load-details header split button.
 * The API only allows terminal transitions (completed / cancelled).
 */
export function useChangeLoadStatusMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ loadId, status }: ChangeLoadStatusVars) => changeLoadStatus(loadId, { status }),
    onSuccess: async (_data, { loadId }) => {
      await queryClient.invalidateQueries({ queryKey: loadsKeys.detail(scopeKey, loadId) });
      queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      toast.success("Load status updated");
    },
    // A locked load refuses this with a 409 that names what is holding it and
    // how to clear it — that sentence is written for the user, so show it.
    onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to update status")),
  });
}
