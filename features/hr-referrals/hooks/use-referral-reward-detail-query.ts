"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrReferralsApi } from "../api/requests";
import { hrReferralsKeys } from "../api/query-keys";

/** Full referral reward detail (`GET /api/v1/hr/referral-rewards/{uuid}`). */
export function useReferralRewardDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: hrReferralsKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => hrReferralsApi.get(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}
