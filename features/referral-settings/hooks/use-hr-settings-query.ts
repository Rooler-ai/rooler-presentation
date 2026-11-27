import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { hrReferralsGetCompanyHrSettings } from "@/shared/api/generated/hr-referrals/hr-referrals";
import type { HRSettingsRead } from "@/shared/api/generated/models";

import { referralSettingsKeys } from "../api/query-keys";

/**
 * Reads the organization's referral-program settings (`GET /hr/settings/referrals`) — one singleton per organization,
 * answered with no `company_uuid` under any selection. Keyed by the scope key like the rest of
 * the slice: a selection change refetches the same row, which is harmless.
 */
export const useHrSettingsQuery = () => {
  const scopeKey = useScopeKey();

  return useQuery<HRSettingsRead>({
    queryKey: referralSettingsKeys.detail(scopeKey),
    queryFn: () => hrReferralsGetCompanyHrSettings(),
    enabled: Boolean(scopeKey),
  });
};
