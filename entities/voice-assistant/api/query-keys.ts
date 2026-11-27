import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("voice-assistant-selector");

/** Selector-side query keys (independent from features/voice-assistants CRUD). */
export const voiceAssistantSelectorKeys = {
  ...base,
  /** Selector list is unparameterised — emits the scope root (`all` shape). */
  list: (scopeKey: QueryScope) => base.all(scopeKey),
};

/**
 * The ONE `voice-calls` factory: the entity's per-owner list, its recording
 * query and the trigger mutation's invalidation build on it, and
 * `features/voice-calls` spreads it into `voiceCallsKeys` — so the two layers
 * cannot drift (a drifted literal silently stops "Call queued" refreshing the
 * calls list).
 */
export const voiceCallsBaseKeys = createQueryKeys("voice-calls");

/** The ONE `voice-schedules` factory — `features/voice-schedules` spreads it, the create mutation invalidates its `all`. */
export const voiceSchedulesBaseKeys = createQueryKeys("voice-schedules");

/** The ONE `voice-batches` factory — `features/voice-batches` spreads it, "Run now" on a schedule invalidates its `all`. */
export const voiceBatchesBaseKeys = createQueryKeys("voice-batches");
