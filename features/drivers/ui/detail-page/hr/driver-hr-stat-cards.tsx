"use client";

import type { DriverRead } from "@/shared/api/generated/models";
import { ReferralRewardStatus } from "@/shared/api/generated/models";
import { StatTrendCard } from "@/shared/ui";
import { IconStar01 } from "@/shared/ui/icons";

import {
  useDriverFeedbackStatsQuery,
  useDriverLeaveBalanceQuery,
  useDriverReferralRewardsQuery,
  useHrReferralSettingsQuery,
} from "../../../hooks/use-driver-hr-records";
import { trendPct, useDriverHrCardsQuery } from "../../../hooks/use-driver-analytics";

/** "150.00" → "150", "302.50" → "302.5" — the "$" renders separately, faded. */
const fmtNum = (value: number): string => Number(value.toFixed(2)).toLocaleString("en-US");

const sumAmounts = (amounts: (string | null | undefined)[]): number =>
  amounts.reduce<number>((total, amount) => total + (Number(amount) || 0), 0);

/** The HR strip runs a 28px figure against the shared card's 32px default. */
const HR_FIGURE = "text-[28px]/10";

/**
 * Summary strip of the HR tab (Figma 1729:124288). Figures are live (rewards,
 * leave balance, feedback summary); the month-over-month trend captions are
 * on the driver-hr-cards analytics endpoint (current vs previous month).
 */
export function DriverHrStatCards({ driver }: { driver: DriverRead }) {
  const userUuid = driver.user?.uuid;

  const rewards = useDriverReferralRewardsQuery(userUuid);
  const settings = useHrReferralSettingsQuery();
  const balance = useDriverLeaveBalanceQuery(driver.uuid);
  const feedback = useDriverFeedbackStatsQuery(userUuid);
  const hrCards = useDriverHrCardsQuery(driver.uuid);

  // Trend captions from the analytics windows (BAC-305): referrals = this
  // month's count; the Unacknowledged card trends on feedback VOLUME — the
  // endpoint carries no unacknowledged split.
  const monthReferrals = hrCards.data?.current?.referrals_count ?? null;
  const referralsTrend =
    monthReferrals == null
      ? undefined
      : monthReferrals > 0
        ? { label: `+${monthReferrals} this month` }
        : ({ label: "0 this month", direction: "none", tone: "muted" } as const);
  const feedbackPct = trendPct(
    hrCards.data?.current?.feedback_count,
    hrCards.data?.previous?.feedback_count,
  );
  const unacknowledgedTrend =
    feedbackPct == null
      ? undefined
      : {
          label: `${feedbackPct > 0 ? "+" : ""}${feedbackPct}% feedback this month`,
          direction: feedbackPct > 0 ? ("up" as const) : ("down" as const),
          tone: feedbackPct >= 0 ? ("positive" as const) : ("negative" as const),
        };

  const rewardRows = rewards.data ?? [];
  const activeRewards = rewardRows.filter((r) => r.status !== ReferralRewardStatus.void);
  const paidTotal = sumAmounts(
    activeRewards.filter((r) => r.status === ReferralRewardStatus.paid).map((r) => r.bonus_amount),
  );
  const rewardsTotal = sumAmounts(activeRewards.map((r) => r.bonus_amount));
  const hiredCount = activeRewards.filter(
    (r) => r.status === ReferralRewardStatus.eligible || r.status === ReferralRewardStatus.paid,
  ).length;

  const balanceItems = balance.data?.items ?? [];
  const leaveUsed = balanceItems.reduce((n, item) => n + item.used, 0);
  const leaveEntitlement = balanceItems.reduce((n, item) => n + item.entitlement, 0);
  const leaveRemaining = balanceItems.reduce((n, item) => n + item.remaining, 0);
  const leavePending = balanceItems.reduce((n, item) => n + item.pending, 0);

  const stats = feedback.data;
  const avgRating = stats?.avg_rating;

  const perHireBonus = Number(settings.data?.bonus_amount) || 0;

  return (
    <div className="@container bg-surface p-3">
      <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5">
        <StatTrendCard
          label="Referral payout"
          value={rewards.isLoading ? "—" : fmtNum(paidTotal)}
          valuePrefix={rewards.isLoading ? undefined : "$"}
          valueSuffix={rewards.isLoading ? undefined : `of $${fmtNum(rewardsTotal)}`}
          valueClassName={HR_FIGURE}
          trend={
            perHireBonus > 0
              ? {
                  label: `$${fmtNum(perHireBonus)} payable on hire`,
                  direction: "none",
                  tone: "muted",
                }
              : undefined
          }
        />
        <StatTrendCard
          label="Referrals"
          value={rewards.isLoading ? "—" : String(activeRewards.length)}
          valueSuffix={rewards.isLoading ? undefined : `of ${hiredCount} hired`}
          valueClassName={HR_FIGURE}
          trend={referralsTrend}
        />
        <StatTrendCard
          label="Leave this month"
          value={balance.isLoading ? "—" : String(leaveUsed)}
          valueSuffix={balance.isLoading ? undefined : `of ${leaveEntitlement} days`}
          valueClassName={HR_FIGURE}
          trend={{
            label: `${leaveRemaining} days left${leavePending > 0 ? ` • ${leavePending} pending` : ""}`,
            direction: "none",
            tone: "muted",
          }}
        />
        <StatTrendCard
          label="Feedback given"
          value={feedback.isLoading ? "—" : String(stats?.total ?? 0)}
          valueSuffix={
            avgRating != null ? (
              <span className="flex items-center gap-0.5">
                {Number(avgRating.toFixed(1))}
                <IconStar01 className="size-3.5 shrink-0" />
              </span>
            ) : undefined
          }
          valueClassName={HR_FIGURE}
          trend={{
            label: `${stats?.positive ?? 0} positive • ${stats?.negative ?? 0} negative`,
            direction: "none",
            tone: "muted",
          }}
        />
        <StatTrendCard
          label="Unacknowledged"
          value={feedback.isLoading ? "—" : String(stats?.unacknowledged ?? 0)}
          valueClassName={HR_FIGURE}
          trend={unacknowledgedTrend}
        />
      </div>
    </div>
  );
}
