/**
 * Referral-public TanStack Query key factory — public contract of the feature.
 * No companyId scoping: these pages are unauthenticated and keyed by referral code.
 */
export const referralPublicKeys = {
  all: ["referral-public"] as const,
  landing: (code: string) => [...referralPublicKeys.all, "landing", code] as const,
};
