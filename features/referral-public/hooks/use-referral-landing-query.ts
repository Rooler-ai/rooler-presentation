"use client";

import { useQuery } from "@tanstack/react-query";

import { referralPublicApi } from "../api/requests";
import { referralPublicKeys } from "../api/query-keys";

/**
 * Fetch the public landing for a referral code. Unauthenticated. Disabled when
 * `code` is empty. Does not retry on 4xx (an invalid/expired code is terminal).
 */
export function useReferralLandingQuery(code: string) {
  return useQuery({
    queryKey: referralPublicKeys.landing(code),
    queryFn: () => referralPublicApi.getLanding(code),
    enabled: Boolean(code),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}
