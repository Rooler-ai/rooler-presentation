"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "sonner";

import { useScopeKey } from "@/shared/tenancy";
import { getApiErrorMessage } from "@/shared/lib";

import { dispatchTrip, type DispatchTripRequest } from "../api/trip";
import { loadsKeys } from "../api/query-keys";

const METHOD_LABELS: Record<string, string> = {
  mobile: "push notification",
  telegram: "Telegram",
  email: "email",
};

interface DispatchTripVars {
  tripUuid: string;
  data: DispatchTripRequest;
}

/**
 * `POST /trips/{uuid}/dispatch` — sends the trip to its driver(s) and flips
 * `dispatched` on it, which is what surfaces the load in the driver app.
 *
 * A second send of a trip that is already out needs `data.resend` — without it
 * the endpoint answers 400. With it, the notification goes again but the
 * first-dispatch milestone (`dispatched_at`, `dispatch_method`, `trip_status`)
 * is left where it was, which is why the toast below says "again" off that same
 * flag rather than off a separate one the caller could set differently.
 */
export function useDispatchTripMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ tripUuid, data }: DispatchTripVars) => dispatchTrip(tripUuid, data),
    onSuccess: (_response, vars) => {
      // `dispatched` + trip_status live on the load detail; the board lists
      // filter by them too — the shared root covers both.
      void queryClient.invalidateQueries({ queryKey: loadsKeys.all(scopeKey) });
      const channel = METHOD_LABELS[vars.data.dispatch_method] ?? vars.data.dispatch_method;
      toast.success(
        vars.data.resend
          ? `Trip sent to the driver again via ${channel}.`
          : `Trip sent to the driver via ${channel}.`,
      );
    },
    onError: (error) => {
      // The telegram channel is rate limited; surface the wait instead of a
      // generic failure.
      if (isAxiosError(error) && error.response?.status === 429) {
        const retryAfter = (error.response.data as { retry_after?: number } | null)?.retry_after;
        showErrorToast(
          retryAfter
            ? `Rate limit exceeded — try again in ${retryAfter}s.`
            : "Rate limit exceeded — try again shortly.",
        );
        return;
      }
      showErrorToast(getApiErrorMessage(error, "Could not dispatch the trip."));
    },
  });
}
