/**
 * Thin wrappers around the orval-generated billing endpoints (Stripe-backed
 * subscription + invoice history). No UI, no toasts — hooks own cache + feedback.
 *
 * Billing is the ORGANIZATION's (D18: one subscription per organization): no
 * endpoint here reads the `?company=` selection or takes a `company_uuid`.
 */
import {
  billingListPlans,
  billingGetSubscription,
  billingGetOrgBillingOverview,
  billingCreateCheckoutSession,
  billingCreatePortalSession,
  billingSyncSubscriptionQuantity,
  billingCancelSubscription,
  billingListInvoices,
  billingInvoicesQueryConfig,
} from "@/shared/api/generated/billing/billing";
import type {
  BillingListInvoicesParams,
  CancelSubscriptionRequest,
  CheckoutSessionCreate,
} from "@/shared/api/generated/models";

export const billingApi = {
  listPlans: () => billingListPlans(),
  getSubscription: () => billingGetSubscription(),
  getOrgBillingOverview: () => billingGetOrgBillingOverview(),
  createCheckoutSession: (data: CheckoutSessionCreate) => billingCreateCheckoutSession(data),
  createPortalSession: () => billingCreatePortalSession(),
  syncSubscriptionQuantity: () => billingSyncSubscriptionQuantity(),
  cancelSubscription: (data: CancelSubscriptionRequest) => billingCancelSubscription(data),
  listInvoices: (params: BillingListInvoicesParams = {}) => billingListInvoices(params),
  invoicesQueryConfig: () => billingInvoicesQueryConfig(),
};
