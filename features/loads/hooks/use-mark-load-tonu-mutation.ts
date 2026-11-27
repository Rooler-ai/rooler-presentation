"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useScopeKey } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import type { LoadMarkTonuRequest } from "@/shared/api/generated/models";

import { markLoadAsTonu } from "../api/loads";
import { loadsKeys } from "../api/query-keys";

/**
 * Mark a load truck-ordered-not-used — `POST /loads/{uuid}/mark-as-tonu`.
 *
 * The whole `loads` root is invalidated, like Retract: one call moves the load
 * (rate, status), its trip (the linehaul is suppressed) and the AR pointer, and
 * every one of those hangs off that root.
 *
 * The toast reports the crew's pay back, because the dispatcher may not have
 * decided it: a null `driver_amount` resolves through the company's TONU
 * policy, and the response is the only place that figure appears.
 */
export function useMarkLoadTonuMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationKey: ["loads", "mark-as-tonu"],
    mutationFn: ({ loadId, data }: { loadId: string; data: LoadMarkTonuRequest }) =>
      markLoadAsTonu(loadId, data),
    onSuccess: async (response, { loadId }) => {
      await queryClient.invalidateQueries({ queryKey: loadsKeys.detail(scopeKey, loadId) });
      queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      const lines = response.accessory_lines_raised;
      toast.success("Load marked TONU", {
        description: `Rate is now ${response.rate}. Driver pay ${response.driver_pay_total} across ${lines} accessorial line${lines === 1 ? "" : "s"}.`,
      });
    },
    /* The refusals are sentences written for the user: a 400 for a load already
       completed, cancelled or invoiced, for no dispatched trip, or for a company
       with no TONU financial type seeded. */
    onError: (error) => showApiErrorToast(error, "Failed to mark the load TONU."),
  });
}
