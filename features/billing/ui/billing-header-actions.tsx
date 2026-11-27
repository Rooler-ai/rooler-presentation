"use client";

import { useState } from "react";

import { Button } from "@/shared/ui/components/button";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconRefreshCw, IconShare04 } from "@/shared/ui/icons";
import { showApiErrorToast, showErrorToast, showSuccessToast } from "@/shared/ui";

import {
  useCreatePortalSessionMutation,
  useSyncSubscriptionQuantityMutation,
} from "../hooks/use-billing-mutations";
import { useSubscriptionQuery } from "../hooks/use-billing-queries";
import { isLiveSubscriptionStatus } from "../model/subscription-status";
import { CancelSubscriptionDialog } from "./cancel-subscription-dialog";

const HEADER_BUTTON_CLASS = "h-9 gap-1.5 rounded-[10px] px-3 text-sm font-medium shadow-none";

/**
 * Section-header actions for the Billing page (Figma 3015:79317): Manage
 * billing (Stripe Portal), Sync truck count, Cancel subscription. Reads the
 * cached `subscription` query itself so the page can mount it above the
 * content (in an `empty:hidden` row); renders nothing until a subscription exists.
 */
export const BillingHeaderActions = () => {
  const subscriptionQuery = useSubscriptionQuery();
  const [cancelOpen, setCancelOpen] = useState(false);
  const portalMutation = useCreatePortalSessionMutation();
  const syncMutation = useSyncSubscriptionQuantityMutation();
  const canUpdate = useCan(PERMISSIONS.BILLING_UPDATE);

  const subscription = subscriptionQuery.data ?? null;
  if (!subscription) return null;

  const isLive = isLiveSubscriptionStatus(subscription.status);
  const canCancel = isLive && !subscription.cancel_at_period_end;

  const handleManageBilling = () => {
    portalMutation.mutate(undefined, {
      onSuccess: (session) => {
        window.location.href = session.url;
      },
      onError: (error: unknown) => showApiErrorToast(error, "Could not open the billing portal."),
    });
  };

  const handleSyncQuantity = () => {
    syncMutation.mutate(undefined, {
      onSuccess: (result) => {
        if (result.ok) {
          showSuccessToast(
            result.quantity != null
              ? `Truck count synced — now billing for ${result.quantity}.`
              : "Truck count synced.",
          );
        } else {
          showErrorToast(result.reason || "Could not sync truck count.");
        }
      },
      onError: (error: unknown) => showApiErrorToast(error, "Could not sync the truck count."),
    });
  };

  if (!canUpdate) return null;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={HEADER_BUTTON_CLASS}
        disabled={portalMutation.isPending}
        onClick={handleManageBilling}
      >
        {portalMutation.isPending ? (
          <Spinner className="size-4" aria-hidden />
        ) : (
          <IconShare04 className="size-4" aria-hidden />
        )}
        Manage billing
      </Button>
      <Button
        type="button"
        variant="outline"
        className={HEADER_BUTTON_CLASS}
        disabled={syncMutation.isPending || !isLive}
        onClick={handleSyncQuantity}
      >
        {syncMutation.isPending ? (
          <Spinner className="size-4" aria-hidden />
        ) : (
          <IconRefreshCw className="size-4" aria-hidden />
        )}
        Sync truck count
      </Button>
      {canCancel ? (
        <Button
          type="button"
          variant="outline"
          className={`${HEADER_BUTTON_CLASS} text-accent-red hover:text-accent-red`}
          onClick={() => setCancelOpen(true)}
        >
          Cancel subscription
        </Button>
      ) : null}

      <CancelSubscriptionDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        currentPeriodEnd={subscription.current_period_end}
      />
    </>
  );
};
