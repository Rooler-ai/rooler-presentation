"use client";

import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { getApiErrorMessage, isAuthError, isForbiddenError } from "@/shared/lib/errors";

import { useOrgBillingOverviewQuery, useSubscriptionQuery } from "../hooks/use-billing-queries";
import { isLiveSubscriptionStatus } from "../model/subscription-status";
import { SubscriptionOverviewCard } from "./subscription-overview-card";
import { PlanPicker } from "./plan-picker";
import { InvoicesTable } from "./invoices-table";

const CARD_CLASS = "flex flex-col gap-3 rounded-xl border border-line bg-surface px-4 pt-3 pb-4";

const MessageCard = ({ children }: { children: React.ReactNode }) => (
  <div className={CARD_CLASS}>{children}</div>
);

/**
 * Billing page body under the Administration rail (rendered inside
 * `CompanySettingsSection`; header actions live in `BillingHeaderActions`).
 * The subscription is the ORGANIZATION's (D18), so the page renders the same
 * under any `?company=` selection and reads nothing from it. Both loads
 * (`subscription`, `organization`) refetch on mount because this page is
 * where Stripe Checkout/Portal return — a cached "no subscription" from
 * before the redirect must not stick.
 */
export const BillingSettingsSection = () => {
  const subscriptionQuery = useSubscriptionQuery();
  const orgOverviewQuery = useOrgBillingOverviewQuery();

  if (subscriptionQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner className="size-6 text-label-tertiary" aria-hidden />
      </div>
    );
  }

  if (subscriptionQuery.isError) {
    // 403 is a ForbiddenError since F015 (no longer folded into AuthError), and it is
    // the status a non-admin actually gets here — without this check it would fall
    // through to the generic "couldn't load" card.
    if (isForbiddenError(subscriptionQuery.error) || isAuthError(subscriptionQuery.error)) {
      return (
        <MessageCard>
          <p className="text-sm leading-5 font-medium text-label-secondary">
            You don&apos;t have access to billing for this organization.
          </p>
        </MessageCard>
      );
    }
    return (
      <MessageCard>
        <p className="text-sm leading-5 font-medium text-label-secondary">
          {getApiErrorMessage(subscriptionQuery.error, "Could not load the subscription.")}
        </p>
        <div>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px] px-3 shadow-none"
            disabled={subscriptionQuery.isFetching}
            onClick={() => void subscriptionQuery.refetch()}
          >
            {subscriptionQuery.isFetching ? "Retrying…" : "Retry"}
          </Button>
        </div>
      </MessageCard>
    );
  }

  const subscription = subscriptionQuery.data ?? null;
  const isLive = subscription ? isLiveSubscriptionStatus(subscription.status) : false;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {subscription ? (
        <SubscriptionOverviewCard subscription={subscription} orgOverview={orgOverviewQuery.data} />
      ) : null}

      {!isLive ? (
        <div className={CARD_CLASS}>
          <div className="flex flex-col gap-1">
            <h3 className="text-lg leading-6 font-semibold text-label">
              {subscription ? "Resubscribe" : "Choose a plan"}
            </h3>
            <p className="text-sm leading-5 font-medium text-label-secondary">
              {subscription
                ? "This subscription is no longer active — pick a plan to resume billing."
                : "Per-truck pricing — pick a plan to start a subscription."}
            </p>
          </div>
          <PlanPicker />
        </div>
      ) : null}

      {subscription ? <InvoicesTable /> : null}
    </div>
  );
};
