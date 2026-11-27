/**
 * Thin wrapper over the generated public referral endpoint. Hits
 * `/api/v1/public/referrals/*` and requires NO authentication (the request
 * interceptor skips token-waiting for `/public/` paths — see shared/api/client).
 *
 * The apply/photo/documents endpoints this feature used to call are retired
 * (handoff: "Quick apply, Add candidate, referral links", 2026-11-06,
 * migration `0051_hiring_intake`): the landing now only names the company (or
 * companies) to apply to, and the apply itself happens on that company's own
 * Quick apply page (`@/features/hiring-public`, `/hiring/apply/{uuid}`),
 * keeping `?ref=<code>`.
 */
import { hrReferralPublicReferralLanding } from "@/shared/api/generated/hr-referral-public/hr-referral-public";

export const referralPublicApi = {
  /** The referral landing: organization, referrer, and the companies to apply to. */
  getLanding: (code: string) => hrReferralPublicReferralLanding(code),
};
