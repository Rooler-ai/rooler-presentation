/**
 * Query-key factory for Voice Calls (scoped on the selection). Spread from
 * `voiceCallsBaseKeys` in entities/voice-assistant — the factory the trigger
 * mutation invalidates and the entity's per-owner list keys on — so the two
 * layers share one prefix by construction.
 */
import type { QueryScope } from "@/shared/api/create-query-keys";
// The light module, not the barrel: key factories must load without the entity UI.
import { voiceCallsBaseKeys } from "@/entities/voice-assistant/api/query-keys";

const base = voiceCallsBaseKeys;

export const voiceCallsKeys = {
  ...base,
  /**
   * Account-wide list, keyed by its unified-envelope params. Under `lists`, so
   * `entities/voice-assistant`'s per-owner slice (same literal prefix) and the
   * trigger mutation's invalidation both reach it.
   */
  list: (scopeKey: QueryScope, params?: unknown) => base.list(scopeKey, params ?? null),
  /** Per-assistant Logs tab list. Under `all` so trigger-call invalidation reaches it. */
  assistantCalls: (scopeKey: QueryScope, assistantUuid: string, params?: unknown) =>
    base.sub(scopeKey, "assistant-calls", assistantUuid, params ?? null),
  /** One batch's call log (`/voice/batches/{uuid}/call-logs`). */
  batchCalls: (scopeKey: QueryScope, batchUuid: string, params?: unknown) =>
    base.sub(scopeKey, "batch-calls", batchUuid, params ?? null),
};
