// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Administration › Safety › Tickets (handoff safety 14 §1 "Settings"). Tickets
 * have no realtime area yet, so the key sits under the Safety root with a
 * `"citations"` segment — the segment the MVR entry's loose invalidation
 * (`features/safety-mvr-entry`) matches on.
 */
export const ticketSettingsKeys = {
  settings: (scopeKey: QueryScope) =>
    [...safetyKeys.all(scopeKey), "citations", "settings"] as const,
};
