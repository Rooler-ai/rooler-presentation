"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  fleetInsuranceAnswerLiabilityCheck,
  fleetInsuranceGetLiability,
} from "@/shared/api/generated/fleet-insurance/fleet-insurance";
import type { LiabilityCheckAnswerIn, LiabilityRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui";

import { fleetInsuranceKeys } from "../api/query-keys";
import { useRefreshOutsideInsurance } from "./use-refresh-outside";
import { useScopeKey } from "@/shared/tenancy";

/** The whole liability panel in one call — `GET /fleet/insurance/liability` (guide 07). */
export const useLiabilityQuery = ({ enabled = true }: { enabled?: boolean } = {}) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetInsuranceKeys.liability(scopeKey),
    queryFn: () => fleetInsuranceGetLiability(),
    enabled: enabled && Boolean(scopeKey),
  });
};

/**
 * "It's active" / "Confirmed lapsed" — the response is the panel, written
 * straight into the cache. The answer also moves the compliance items and the
 * truck / trailer insurance cards (a lapse blocks every unit), so those refetch.
 */
export const useAnswerLiabilityCheckMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const refreshOutside = useRefreshOutsideInsurance();
  return useMutation({
    mutationKey: ["fleet-insurance", "liability", "answer"],
    mutationFn: ({ checkUuid, data }: { checkUuid: string; data: LiabilityCheckAnswerIn }) =>
      fleetInsuranceAnswerLiabilityCheck(checkUuid, data),
    onSuccess: (read: LiabilityRead) => {
      queryClient.setQueryData(fleetInsuranceKeys.liability(scopeKey), read);
      void refreshOutside().catch(logger.captureException);
    },
    onError: (error) => {
      showApiErrorToast(error, "Could not record the answer.");
      // A 409 means FMCSA's files already show the filing — refetch so the check disappears.
      void queryClient
        .invalidateQueries({ queryKey: fleetInsuranceKeys.liability(scopeKey) })
        .catch(logger.captureException);
    },
  });
};
