/**
 * Billing TanStack Query key factory — public contract of the feature.
 * External code may import only this to invalidate the cache.
 *
 * Keyed by the ORGANIZATION uuid, not the company scope key: billing is one
 * Stripe customer and one subscription per organization (doc 12 §2.8), so a
 * `?company=` change must neither refetch it nor split it into one cache entry
 * per selection. An organization switch clears the whole cache anyway.
 */
type OrgKey = string | null | undefined;

export const billingKeys = {
  all: (orgUuid: OrgKey) => ["billing", orgUuid || "none"] as const,
  plans: (orgUuid: OrgKey) => [...billingKeys.all(orgUuid), "plans"] as const,
  subscription: (orgUuid: OrgKey) => [...billingKeys.all(orgUuid), "subscription"] as const,
  orgOverview: (orgUuid: OrgKey) => [...billingKeys.all(orgUuid), "org-overview"] as const,
  invoices: (orgUuid: OrgKey) => [...billingKeys.all(orgUuid), "invoices"] as const,
  invoicesList: <TParams>(orgUuid: OrgKey, params: TParams) =>
    [...billingKeys.invoices(orgUuid), params] as const,
};
