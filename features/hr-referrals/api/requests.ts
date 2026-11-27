/**
 * Thin wrappers over the generated `hr-referrals` client — one adapter file to
 * fix if the backend relocates the tag on a regen. The driver-payroll-lines
 * lookup lives here too, since paying a reward attaches it to one.
 */
import { accountingApV2DriverPayrollLinesList } from "@/shared/api/generated/accounting-—-ap-v2-driver-payroll-lines/accounting-—-ap-v2-driver-payroll-lines";
import {
  hrReferralsGetCompanyReferralReward,
  hrReferralsListCompanyReferralRewards,
  hrReferralsPayCompanyReferralReward,
  hrReferralsReferralRewardsQueryConfig,
} from "@/shared/api/generated/hr-referrals/hr-referrals";

import type {
  AccountingApV2DriverPayrollLinesListParams,
  HrReferralsListCompanyReferralRewardsParams,
  ReferralRewardPay,
} from "../model/types";

export const hrReferralsApi = {
  list: (params: HrReferralsListCompanyReferralRewardsParams) =>
    hrReferralsListCompanyReferralRewards(params),
  get: (uuid: string) => hrReferralsGetCompanyReferralReward(uuid),
  pay: (uuid: string, body: ReferralRewardPay) => hrReferralsPayCompanyReferralReward(uuid, body),
  queryConfig: () => hrReferralsReferralRewardsQueryConfig(),
  listPayrollLines: (params: AccountingApV2DriverPayrollLinesListParams) =>
    accountingApV2DriverPayrollLinesList(params),
};
