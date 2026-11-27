import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { hrReferralsUpdateCompanyHrSettings } from "@/shared/api/generated/hr-referrals/hr-referrals";
import type { HRSettingsUpsert } from "@/shared/api/generated/models";

import { referralSettingsKeys } from "../api/query-keys";

/** Upserts the organization's referral-program settings (`PUT /hr/settings/referrals`) and refreshes the cache. */
export const useUpdateHrSettingsMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: HRSettingsUpsert) => hrReferralsUpdateCompanyHrSettings(data),
    onSuccess: (updated) => {
      queryClient.setQueryData(referralSettingsKeys.detail(scopeKey), updated);
    },
  });
};
