import type { QueryScope } from "@/shared/api/create-query-keys";
// The light module, not the barrel: key factories must load without the entity UI.
import { voiceBatchesBaseKeys } from "@/entities/voice-assistant/api/query-keys";

/** Spread from the entity's shared factory, which sibling features invalidate. */
const base = voiceBatchesBaseKeys;

export const voiceBatchesKeys = {
  ...base,
  /** Param-less list key — emits the same array as `lists(scopeKey)`. */
  list: (scopeKey: QueryScope) => base.lists(scopeKey),
};
