import { safetyKeys } from "@/entities/safety";
import type { QueryScope } from "@/shared/api/create-query-keys";
import type {
  SafetyDisputesDisputeOptionsParams,
  SafetyDisputesListDisputesParams,
} from "@/shared/api/generated/models";

const AREA = "disputes" as const;

/**
 * Every Disputes query lives under `safetyKeys.area(cid, "disputes")`, so the
 * section's realtime handler (`area = "disputes"`) and a write's own
 * invalidation reach all of them.
 */
export const disputesKeys = {
  area: (scopeKey: QueryScope) => safetyKeys.area(scopeKey, AREA),
  list: (scopeKey: QueryScope, params: Omit<SafetyDisputesListDisputesParams, "page">) =>
    safetyKeys.list(scopeKey, AREA, params),
  summary: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, AREA, "summary"),
  candidates: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, AREA, "candidates"),
  records: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, AREA, "records"),
  options: (scopeKey: QueryScope, params: SafetyDisputesDisputeOptionsParams) =>
    safetyKeys.sub(scopeKey, AREA, "options", params),
  violationCode: (scopeKey: QueryScope, code: string) =>
    safetyKeys.sub(scopeKey, AREA, "violation-code", code),
  detail: (scopeKey: QueryScope, uuid: string) => safetyKeys.detail(scopeKey, AREA, uuid),
};
