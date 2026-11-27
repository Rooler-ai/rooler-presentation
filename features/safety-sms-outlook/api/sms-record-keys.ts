import { safetyKeys } from "@/entities/safety";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * The "Safety record" view's queries. Each sits under the Safety root whose
 * realtime `area` moves it, so `useSafetyRealtime` refetches it with no
 * handler of its own: the overview and the category detail under
 * `sms_outlook` (inspections, violations, crashes and disputes all move it),
 * each records tab under its own board's root.
 */
export const smsRecordKeys = {
  /** Every `/carriers/mine/sms*` read — invalidate after a percentile or dispute write. */
  all: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "sms_outlook", "record"),
  overview: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "sms_outlook", "record", "overview"),
  category: (scopeKey: QueryScope, key: string, limit: number) =>
    safetyKeys.sub(scopeKey, "sms_outlook", "record", "category", key, limit),
  inspections: (scopeKey: QueryScope, params: unknown) =>
    safetyKeys.sub(scopeKey, "inspections", "sms-record", params),
  violations: (scopeKey: QueryScope, params: unknown) =>
    safetyKeys.sub(scopeKey, "violations", "sms-record", params),
  disputes: (scopeKey: QueryScope, params: unknown) =>
    safetyKeys.sub(scopeKey, "disputes", "sms-record", params),
  /** `GET /fmcsa/sync-status` — the strip's snapshot date. */
  syncStatus: (scopeKey: QueryScope) =>
    safetyKeys.sub(scopeKey, "sms_outlook", "record", "sync-status"),
};
