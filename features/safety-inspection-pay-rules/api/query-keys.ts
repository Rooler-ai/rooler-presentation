// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Administration › Safety › Inspection pay rules (handoff safety 12 §1) — under
 * the `pay_decisions` area, so the area's realtime invalidation reaches it too.
 */
export const inspectionPayRuleKeys = {
  page: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "pay_decisions", "inspection-pay-rules"),
  versions: (scopeKey: QueryScope) =>
    safetyKeys.sub(scopeKey, "pay_decisions", "inspection-pay-rules", "versions"),
};
