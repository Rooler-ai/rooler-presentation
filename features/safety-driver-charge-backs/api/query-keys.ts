// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * The driver's lease charge-back list (handoff safety 12 §8), under the
 * `pay_decisions` area so a `safety.changed` message for that area (and the
 * Settings save that touches a driver's pay) can reach it via `safetyKeysForAreas`.
 */
export const chargeBackItemsKeys = {
  detail: (scopeKey: QueryScope, driverUuid: string) =>
    safetyKeys.sub(scopeKey, "pay_decisions", "charge-back-items", driverUuid),
};
