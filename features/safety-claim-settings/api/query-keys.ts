// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Administration › Safety › Claims (handoff safety 11 "Settings") — under the
 * `claims` area, so the area's realtime invalidation reaches it too.
 */
export const claimSettingsKeys = {
  settings: (scopeKey: QueryScope) => safetyKeys.claimSettings(scopeKey),
};
