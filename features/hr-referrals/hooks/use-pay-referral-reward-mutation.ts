"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { hrReferralsApi } from "../api/requests";
import { hrReferralsKeys } from "../api/query-keys";

export interface PayReferralRewardArgs {
  uuid: string;
  /** Draft payroll line the bonus is attached to as a line item. */
  payrollLineUuid: string;
}

/**
 * Pay a referral reward (`POST /referral-rewards/{uuid}/pay`) by attaching it to
 * a driver payroll line. Returns the updated reward; we seed the detail cache
 * and invalidate the lists so the new `paid` status shows immediately.
 */
export function usePayReferralRewardMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, payrollLineUuid }: PayReferralRewardArgs) =>
      hrReferralsApi.pay(uuid, { driver_payroll_line_uuid: payrollLineUuid }),
    onSuccess: (updated) => {
      queryClient.setQueryData(hrReferralsKeys.detail(scopeKey, updated.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: hrReferralsKeys.lists(scopeKey) });
    },
  });
}
