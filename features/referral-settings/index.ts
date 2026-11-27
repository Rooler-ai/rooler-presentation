/**
 * Referral settings — the organization's referral-program configuration.
 * Import from `@features/referral-settings` only; avoid deep imports.
 */
export { referralSettingsKeys } from "./api/query-keys";
export { useHrSettingsQuery, useUpdateHrSettingsMutation } from "./hooks";
export { ReferralSettingsPage } from "./ui";
