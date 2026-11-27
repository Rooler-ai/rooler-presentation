/**
 * Referral (HR) settings TanStack Query key factory. The endpoint is a
 * per-ORGANIZATION singleton (not per company), so there is no per-record
 * key — `detail` is the single entry (no uuid segment).
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("hr", "referral-settings");

export const referralSettingsKeys = {
  ...base,
  detail: (scopeKey: QueryScope) => base.sub(scopeKey, "detail"),
};
