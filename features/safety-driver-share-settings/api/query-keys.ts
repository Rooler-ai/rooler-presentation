// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Administration › Safety › Driver's share (handoff safety 12 §3) — under the
 * `pay_decisions` area, so its realtime invalidation reaches it too.
 */
export const driverShareSettingsKeys = {
  settings: (scopeKey: QueryScope) => safetyKeys.damageShareSettings(scopeKey),
};
