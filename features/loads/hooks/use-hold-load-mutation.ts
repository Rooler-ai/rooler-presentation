"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useScopeKey } from "@/shared/tenancy";
import { getApiErrorMessage } from "@/shared/lib";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import { updateLoad } from "../api/loads";
import { loadsKeys } from "../api/query-keys";

interface HoldLoadVars {
  loadId: string;
  /** `false` lifts the hold — the backend clears `hold_reason` and the lock itself. */
  onHold: boolean;
  holdReason?: string;
  /** Ignored when lifting; only meaningful alongside `onHold: true`. */
  shouldLock?: boolean;
}

/**
 * Park / un-park a load. There is no dedicated hold endpoint — it is the plain
 * load PATCH carrying `on_hold` (+ `hold_reason` / `should_lock`), verified
 * against the live spec.
 *
 * `should_lock` is what turns a hold into a freeze: with it, the load and its
 * stops refuse every edit (the same 409 path an invoice lock uses) until the
 * hold is lifted. Without it the load stays fully editable, which is the point
 * of most holds — it is parked so somebody can fix it.
 */
export function useHoldLoadMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ loadId, onHold, holdReason, shouldLock }: HoldLoadVars) =>
      updateLoad(
        loadId,
        onHold
          ? { on_hold: true, hold_reason: holdReason, should_lock: shouldLock ?? false }
          : { on_hold: false },
      ),
    onSuccess: async (_load, { loadId, onHold }) => {
      await queryClient.invalidateQueries({ queryKey: loadsKeys.detail(scopeKey, loadId) });
      queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      toast.success(onHold ? "Load put on hold" : "Hold removed");
    },
    // A load already frozen by an invoice / settlement refuses the PATCH with a
    // 409 naming the holder — that sentence is written for the user.
    onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to update hold")),
  });
}
