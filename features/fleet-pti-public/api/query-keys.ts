/**
 * Query-key factory for the public PTI link. No companyId scoping: this page
 * is unauthenticated and keyed by link token.
 */
export const fleetPtiPublicKeys = {
  all: ["fleet-pti-public"] as const,
  occurrence: (token: string) => [...fleetPtiPublicKeys.all, token] as const,
};
