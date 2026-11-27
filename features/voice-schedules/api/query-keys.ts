/**
 * Query keys for call schedules, spread from `voiceSchedulesBaseKeys` in
 * entities/voice-assistant — the factory `useCreateCallScheduleMutation`
 * invalidates — so both layers share one prefix by construction.
 */
import type { QueryScope } from "@/shared/api/create-query-keys";
// The light module, not the barrel: key factories must load without the entity UI.
import { voiceSchedulesBaseKeys } from "@/entities/voice-assistant/api/query-keys";

const base = voiceSchedulesBaseKeys;

export const voiceSchedulesKeys = {
  ...base,
  list: (scopeKey: QueryScope, params?: unknown) => base.list(scopeKey, params ?? null),
};
