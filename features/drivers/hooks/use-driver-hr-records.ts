"use client";

import { useQuery } from "@tanstack/react-query";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { useScopeKey } from "@/shared/tenancy";
import { accountingDriverContractsListContracts } from "@/shared/api/generated/accounting-driver-contracts/accounting-driver-contracts";
import { hrFeedbackCompanyFeedbackSummary } from "@/shared/api/generated/hr-feedback/hr-feedback";
import {
  hrLeaveRequestsDriverLeaveBalance,
  hrLeaveRequestsListCompanyLeaveRequests,
} from "@/shared/api/generated/hr-leave-requests/hr-leave-requests";
import {
  hrReferralsGetCompanyHrSettings,
  hrReferralsListCompanyReferralRewards,
} from "@/shared/api/generated/hr-referrals/hr-referrals";
import type {
  DriverContractRead,
  LeaveRequestRead,
  MemberFeedbackSummary,
  ReferralRewardListRead,
} from "@/shared/api/generated/models";
import { isUuid } from "@/shared/lib/uuid";

import { driversKeys } from "../api/query-keys";

const byDriverFilter = (driverUuid: string) =>
  JSON.stringify({ "driver.uuid": { $eq: driverUuid } });

/** Every contract the driver ever had, newest first — the HR tab's history table. */
export function useDriverContractHistoryQuery(driverUuid: string | null) {
  // Other domain than the driver — a member who may read the driver need not hold it.
  const canRead = useCan(PERMISSIONS.DRIVER_CONTRACTS_READ);
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: driversKeys.hr(scopeKey, driverUuid ?? "none", "contracts"),
    queryFn: async (): Promise<DriverContractRead[]> => {
      const page = await accountingDriverContractsListContracts({
        filters: byDriverFilter(driverUuid!),
        sort: "created_at:desc",
        limit: 100,
      });
      return page.items ?? [];
    },
    enabled: canRead && Boolean(scopeKey) && isUuid(driverUuid),
  });
}

/** Per-type vacation/sick/... balance for the year — `GET /hr/drivers/{uuid}/leave-balance`. */
export function useDriverLeaveBalanceQuery(driverUuid: string | null) {
  // Other domain than the driver — a member who may read the driver need not hold it.
  const canRead = useCan(PERMISSIONS.LEAVE_REQUEST_READ);
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: driversKeys.hr(scopeKey, driverUuid ?? "none", "leave-balance"),
    queryFn: () => hrLeaveRequestsDriverLeaveBalance(driverUuid!),
    enabled: canRead && Boolean(scopeKey) && isUuid(driverUuid),
  });
}

/** The driver's leave requests, newest first. */
export function useDriverLeaveRequestsQuery(driverUuid: string | null) {
  // Other domain than the driver — a member who may read the driver need not hold it.
  const canRead = useCan(PERMISSIONS.LEAVE_REQUEST_READ);
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: driversKeys.hr(scopeKey, driverUuid ?? "none", "leave-requests"),
    queryFn: async (): Promise<LeaveRequestRead[]> => {
      const page = await hrLeaveRequestsListCompanyLeaveRequests({
        filters: byDriverFilter(driverUuid!),
        sort: "created_at:desc",
        limit: 100,
      });
      return page.items ?? [];
    },
    enabled: canRead && Boolean(scopeKey) && isUuid(driverUuid),
  });
}

/**
 * Referral rewards where this driver's *user* is the referrer — server-side
 * `referrer.uuid` filter (confirmed via /hr/referral-rewards/query-config).
 */
export function useDriverReferralRewardsQuery(userUuid: string | null | undefined) {
  // Other domain than the driver — a member who may read the driver need not hold it.
  const canRead = useCan(PERMISSIONS.REFERRAL_REWARD_READ);
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: driversKeys.hr(scopeKey, userUuid ?? "none", "referral-rewards"),
    queryFn: async (): Promise<ReferralRewardListRead[]> => {
      const page = await hrReferralsListCompanyReferralRewards({
        filters: JSON.stringify({ "referrer.uuid": { $eq: userUuid } }),
        sort: "created_at:desc",
        limit: 100,
      });
      return page.items ?? [];
    },
    enabled: canRead && Boolean(scopeKey) && isUuid(userUuid ?? null),
  });
}

/** Company HR settings — the per-hire bonus amount on the Referral payout card. */
export function useHrReferralSettingsQuery() {
  // Other domain than the driver — a member who may read the driver need not hold it.
  const canRead = useCan(PERMISSIONS.REFERRAL_SETTINGS_READ);
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: ["hr", scopeKey ?? "none", "referral-settings", "detail"],
    queryFn: () => hrReferralsGetCompanyHrSettings(),
    enabled: canRead && Boolean(scopeKey),
  });
}

/**
 * Feedback counts about this driver (as the subject): total / positive /
 * negative / unacknowledged / avg rating — picked from the company summary's
 * `by_member` rollup by the driver's user uuid.
 */
export function useDriverFeedbackStatsQuery(userUuid: string | null | undefined) {
  // Other domain than the driver — a member who may read the driver need not hold it.
  const canRead = useCan(PERMISSIONS.FEEDBACK_READ);
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: driversKeys.hr(scopeKey, userUuid ?? "none", "feedback-stats"),
    queryFn: async (): Promise<MemberFeedbackSummary | null> => {
      const summary = await hrFeedbackCompanyFeedbackSummary();
      return summary.by_member?.find((member) => member.subject_user.uuid === userUuid) ?? null;
    },
    enabled: canRead && Boolean(scopeKey) && isUuid(userUuid ?? null),
  });
}
