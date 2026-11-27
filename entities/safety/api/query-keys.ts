import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

import type { SafetyArea } from "../model/areas";

/**
 * A root under `["safety", scopeKey]`: one per realtime `area`, plus the SMS
 * outlook, which no message names but which inspections, violations, crashes
 * and disputes all move.
 */
export type SafetyKeyRoot = SafetyArea | "sms_outlook";

const base = createQueryKeys("safety");

const area = (scopeKey: QueryScope, root: SafetyKeyRoot) => base.sub(scopeKey, root);

/**
 * The Safety section's query keys. Every Safety screen query lives under one
 * of these roots, so `useSafetyRealtime` (and a write's own invalidation of
 * `safetyKeys.area(...)`) reaches it:
 *
 *   all(cid)                     → ["safety", cid]
 *   area(cid, "claims")          → ["safety", cid, "claims"]
 *   sub(cid, "claims", "x", 1)   → ["safety", cid, "claims", "x", 1]
 *   list(cid, "claims", params)  → ["safety", cid, "claims", "list", params]
 *   detail(cid, "claims", uuid)  → ["safety", cid, "claims", "detail", uuid]
 *
 * Extend per screen with `sub` (`safetyKeys.sub(cid, "inspections", "attention")`),
 * never with an inline array.
 */
export const safetyKeys = {
  all: base.all,
  area,
  sub: (scopeKey: QueryScope, root: SafetyKeyRoot, ...parts: readonly unknown[]) =>
    [...area(scopeKey, root), ...parts] as const,
  list: <TParams>(scopeKey: QueryScope, root: SafetyKeyRoot, params: TParams) =>
    [...area(scopeKey, root), "list", params] as const,
  detail: (scopeKey: QueryScope, root: SafetyKeyRoot, uuid: string) =>
    [...area(scopeKey, root), "detail", uuid] as const,
  /** `GET /safety/summary` — the tab badges. */
  summary: (scopeKey: QueryScope) => area(scopeKey, "summary"),
  /** `GET /safety/sms/outlook` root; add the assumptions with `sub`. */
  smsOutlook: (scopeKey: QueryScope) => area(scopeKey, "sms_outlook"),
  /** Driver events & coaching root (handoff 10). */
  events: (scopeKey: QueryScope) => area(scopeKey, "events"),
  /**
   * `GET /settings/safety/claims` (Administration › Safety › Claims). Kept here,
   * not in its feature, because `shared_fault_share_percent` is one value that
   * both it and `damageShareSettings` edit — each save refreshes the other.
   */
  claimSettings: (scopeKey: QueryScope) => [...area(scopeKey, "claims"), "settings"] as const,
  /** `GET /settings/safety/damage-share` (Administration › Safety › Driver's share); see `claimSettings`. */
  damageShareSettings: (scopeKey: QueryScope) =>
    [...area(scopeKey, "pay_decisions"), "damage-share-settings"] as const,
};
