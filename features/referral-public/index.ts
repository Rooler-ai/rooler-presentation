/**
 * Referral-public feature — the unauthenticated referral landing served at
 * `/r/{code}`. It names the company (or companies) to apply to; the apply
 * itself happens on `@/features/hiring-public`'s Quick apply page
 * (`/hiring/apply/{uuid}`), keeping `?ref=`. Import from
 * `@/features/referral-public` only.
 */
export { ReferralApplyPage } from "./ui/referral-apply-page";
export { referralPublicKeys } from "./api/query-keys";
export { referralPublicApi } from "./api/requests";
export type { PublicReferralLanding, PublicReferralCompany } from "./model/types";
