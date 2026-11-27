// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Pay decisions (handoff 11, S1.5) — every key under
 * `safetyKeys.area(scopeKey, "pay_decisions")`, so `useSafetyRealtime` (area
 * `pay_decisions`) and a command's own invalidation of `root` reach the queue,
 * the query-config and the open decision at once.
 */
export const payDecisionKeys = {
  root: (scopeKey: QueryScope) => safetyKeys.area(scopeKey, "pay_decisions"),
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    safetyKeys.list(scopeKey, "pay_decisions", params),
  detail: (scopeKey: QueryScope, decisionUuid: string) =>
    safetyKeys.detail(scopeKey, "pay_decisions", decisionUuid),
};
