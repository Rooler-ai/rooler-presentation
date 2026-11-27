"use client";

import { cn } from "@/shared/lib/cn";
import { formatDate, capitalize } from "@/shared/lib/format";

import type { OrgBillingOverviewRead, SubscriptionRead } from "@/shared/api/generated/models";

import { subscriptionStatusConfig } from "../model/subscription-status";

export interface SubscriptionOverviewCardProps {
  subscription: SubscriptionRead;
  orgOverview: OrgBillingOverviewRead | undefined;
}

/**
 * Subscription summary card (Figma 3019:80060) — the organization's one
 * subscription. Actions live in `BillingHeaderActions`.
 */
export const SubscriptionOverviewCard = ({
  subscription,
  orgOverview,
}: SubscriptionOverviewCardProps) => {
  const statusConfig = subscriptionStatusConfig(subscription.status);

  const paymentMethod =
    orgOverview?.default_payment_method_brand && orgOverview.default_payment_method_last4
      ? `${capitalize(orgOverview.default_payment_method_brand)} •••• ${orgOverview.default_payment_method_last4}`
      : null;

  const trucks = (count: number) => `${count} truck${count === 1 ? "" : "s"}`;
  // The live count the organization owns right now (assigned + pool). When it
  // drifts from the billed quantity, "Sync truck count" is what reconciles it
  // — so the drift is what the row highlights.
  const billableTruckCount = orgOverview?.billable_truck_count;
  const quantityDrifted =
    billableTruckCount !== undefined && billableTruckCount !== subscription.quantity;

  const rows: { label: string; value: string; className?: string }[] = [
    { label: "Trucks billed", value: trucks(subscription.quantity) },
  ];
  if (billableTruckCount !== undefined) {
    rows.push({
      label: "Billable trucks",
      value: quantityDrifted
        ? `${trucks(billableTruckCount)} — out of sync`
        : trucks(billableTruckCount),
      className: quantityDrifted ? "text-accent-orange" : undefined,
    });
  }
  rows.push({
    label: "Current period",
    value: `${formatDate(subscription.current_period_start)} – ${formatDate(subscription.current_period_end)}`,
  });
  if (subscription.trial_end) {
    rows.push({ label: "Trial ends", value: formatDate(subscription.trial_end) });
  }
  if (subscription.cancel_at_period_end) {
    rows.push({
      label: "Cancels on",
      value: formatDate(subscription.current_period_end),
      className: "text-accent-orange",
    });
  }
  rows.push(
    { label: "Billing email", value: orgOverview?.billing_email ?? "—" },
    {
      label: "Payment method",
      value: paymentMethod ?? (orgOverview?.has_billing_customer ? "Not on file" : "—"),
    },
  );

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface px-4 pt-3 pb-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg leading-6 font-semibold text-label">
          {subscription.plan_name ?? subscription.plan_tier ?? "Subscription"}
        </h3>
        <span
          className={cn(
            "inline-flex h-6 items-center rounded-[14px] bg-surface-card px-3 text-xs leading-[18px] font-medium",
            statusConfig.toneClassName,
          )}
        >
          {statusConfig.label}
        </span>
      </div>
      <div className="h-px w-full bg-line" aria-hidden />
      <dl className="flex flex-col gap-1.5 text-sm leading-5 font-medium">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center gap-4">
            <dt className="w-[132px] shrink-0 text-label-secondary">{row.label} :</dt>
            <dd className={cn("min-w-0 truncate text-label", row.className)}>{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
