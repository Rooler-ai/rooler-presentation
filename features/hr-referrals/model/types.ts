/**
 * HR Referrals — type seam over the generated `hr-referrals` client. Features
 * import from here, not from `shared/api/generated/*` directly.
 */
export type {
  ReferralRewardListRead,
  ReferralRewardRead,
  ReferralRewardPay,
  PageReferralRewardListRead,
  HrReferralsListCompanyReferralRewardsParams,
  // Driver payroll lines — the target a referral bonus is attached to on pay.
  // List endpoint returns Detail rows (rich fields — driver, payroll_run, totals).
  DriverPayrollLineDetail,
  AccountingApV2DriverPayrollLinesListParams,
} from "@/shared/api/generated/models";

export { ReferralRewardStatus, DriverPayrollLineStatus } from "@/shared/api/generated/models";
