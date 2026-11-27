"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useOrg } from "@/shared/tenancy";
import type {
  CancelSubscriptionRequest,
  CheckoutSessionCreate,
} from "@/shared/api/generated/models";

import { billingApi } from "../api/billing-api";
import { billingKeys } from "../api/query-keys";

/** Start hosted Checkout for a plan. Caller redirects on success (`data.url`). */
export const useCreateCheckoutSessionMutation = () =>
  useMutation({
    mutationFn: (data: CheckoutSessionCreate) => billingApi.createCheckoutSession(data),
  });

/** Open the Stripe Customer Portal. Caller redirects on success (`data.url`). */
export const useCreatePortalSessionMutation = () =>
  useMutation({
    mutationFn: () => billingApi.createPortalSession(),
  });

export const useSyncSubscriptionQuantityMutation = () => {
  const queryClient = useQueryClient();
  const orgUuid = useOrg().uuid;

  return useMutation({
    mutationFn: () => billingApi.syncSubscriptionQuantity(),
    onSuccess: (result) => {
      // 200 on both outcomes — `ok` carries the real result, `reason` explains a no-op/failure.
      if (result.ok) {
        void queryClient.invalidateQueries({ queryKey: billingKeys.subscription(orgUuid) });
      }
    },
  });
};

export const useCancelSubscriptionMutation = () => {
  const queryClient = useQueryClient();
  const orgUuid = useOrg().uuid;

  return useMutation({
    mutationFn: (data: CancelSubscriptionRequest) => billingApi.cancelSubscription(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: billingKeys.subscription(orgUuid) });
    },
  });
};
