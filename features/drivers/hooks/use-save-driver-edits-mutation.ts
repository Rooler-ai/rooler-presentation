"use client";

import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { getApiErrorMessage } from "@/shared/lib";

import { driversKeys } from "../api/query-keys";
import { saveDriverEdits, type SaveDriverEditsVars } from "../lib/save-driver-edits";

export type { SaveDriverEditsVars };

/**
 * One Save for the driver detail page's edit mode: fires only the endpoints
 * whose card actually changed. The driver's own PATCH runs first and alone —
 * it is the one write the operator may still turn down (equipment held by
 * another driver), and declining must leave every card unsaved. Pair/unpair
 * follow it (both touch the driver row); the unrelated resources go in parallel.
 * Resolves `false` when that reassignment was declined.
 */
export function useSaveDriverEditsMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (vars: SaveDriverEditsVars): Promise<boolean> => saveDriverEdits(vars),
    onSuccess: (saved) => {
      if (!saved) return;
      // `all` covers the detail, the lists and the per-driver related records.
      void queryClient.invalidateQueries({ queryKey: driversKeys.all(scopeKey) });
      showSuccessToast("Driver updated.");
    },
    onError: (error) => {
      showErrorToast(getApiErrorMessage(error, "Could not save the driver."));
      // The writes are separate requests: one refused, the others may be saved.
      // Without a refetch a second Save reads "no contract / contact yet" from
      // the old cache and creates another one.
      void queryClient.invalidateQueries({ queryKey: driversKeys.all(scopeKey) });
    },
  });
}
