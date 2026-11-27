/**
 * Insurer unit-notice TanStack Query key factory — public contract of the
 * feature. No scopeKey scoping: the page is unauthenticated and keyed by the
 * link token.
 */
export const insurancePublicKeys = {
  all: ["insurance-public"] as const,
  unitNotice: (token: string) => [...insurancePublicKeys.all, "unit-notice", token] as const,
};
