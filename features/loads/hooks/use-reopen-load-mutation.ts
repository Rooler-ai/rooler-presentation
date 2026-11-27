"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { reopenLoad } from "../api/loads";
import { loadsKeys } from "../api/query-keys";

/**
 * Retract a completed load — `POST /loads/{uuid}/reopen`, the office's undo for
 * a last stop marked done too early. The load comes back as `in_progress` with
 * that stop current and `enroute` again.
 *
 * Invalidating the company's whole `loads` root is deliberate rather than the
 * detail alone: one reopen moves the load, its trip, its current waypoint, the
 * header stepper (`stages`) and the AR pointer (`ar`) at once, and every one of
 * those hangs off this root. The live board is NOT invalidated here: the
 * endpoint emits the same events a forward transition sends, so the board and
 * the driver app move on their own realtime channel.
 */
export function useReopenLoadMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["loads", "reopen"],
    mutationFn: (loadId: string) => reopenLoad(loadId),
    onSuccess: async (_response, loadId) => {
      await queryClient.invalidateQueries({ queryKey: loadsKeys.detail(scopeKey, loadId) });
      queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      toast.success("Load retracted");
    },
    /* The refusals are all sentences written for the user: a 409 names the AR
       batch, invoice or settled settlement holding the load — or the other load
       a crew member has already started — and a 400 says it is not completed. */
    onError: (error) => showApiErrorToast(error, "Failed to retract the load."),
  });
}
