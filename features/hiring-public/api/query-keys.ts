/**
 * Hiring-public TanStack Query key factory — public contract of the feature.
 * No companyId scoping: these pages are unauthenticated and keyed by link token.
 */
export const hiringPublicKeys = {
  all: ["hiring-public"] as const,
  quickApply: (companyUuid: string, src?: string | null, ref?: string | null) =>
    [
      ...hiringPublicKeys.all,
      "quick-apply",
      companyUuid,
      { src: src ?? null, ref: ref ?? null },
    ] as const,
  privacyNotice: (companyUuid: string) =>
    [...hiringPublicKeys.all, "quick-apply", companyUuid, "privacy-notice"] as const,
  consentPacket: (token: string) => [...hiringPublicKeys.all, "consents", token] as const,
  application: (token: string) => [...hiringPublicKeys.all, "application", token] as const,
  applicationStart: (token: string) => [...hiringPublicKeys.application(token), "start"] as const,
  applicationForm: (token: string) => [...hiringPublicKeys.application(token), "form"] as const,
  applicationDraft: (token: string) => [...hiringPublicKeys.application(token), "draft"] as const,
  applicationReview: (token: string) => [...hiringPublicKeys.application(token), "review"] as const,
};
