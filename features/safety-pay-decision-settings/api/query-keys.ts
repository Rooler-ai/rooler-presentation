// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Administration › Safety › Pay decisions (handoff safety 12 §2) — under the
 * `pay_decisions` area, so the queue's realtime invalidation reaches it too.
 */
export const payDecisionSettingsKeys = {
  settings: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "pay_decisions", "settings"),
};
