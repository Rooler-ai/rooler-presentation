/** Thin wrappers over the generated call-schedule endpoints (BAC-371). */
import {
  voiceAiCallSchedulesCallSchedulesQueryConfig,
  voiceAiCallSchedulesDeleteCallSchedule,
  voiceAiCallSchedulesGetCallSchedule,
  voiceAiCallSchedulesListCallSchedules,
  voiceAiCallSchedulesRunCallScheduleNow,
  voiceAiCallSchedulesUpdateCallSchedule,
} from "@/shared/api/generated/voice-ai-—-call-schedules/voice-ai-—-call-schedules";
import type { VoiceAiCallSchedulesListCallSchedulesParams } from "@/shared/api/generated/models";

import type { CallScheduleUpdate } from "../model/types";

export const voiceSchedulesApi = {
  /** Unified envelope (`filters` / `sort` / `search` / `page` / `limit`). */
  list: (params?: VoiceAiCallSchedulesListCallSchedulesParams) =>
    voiceAiCallSchedulesListCallSchedules(params),
  queryConfig: () => voiceAiCallSchedulesCallSchedulesQueryConfig(),
  get: (uuid: string) => voiceAiCallSchedulesGetCallSchedule(uuid),
  /** Merge PATCH — explicit `null` clears; `next_run_at` is recomputed server-side. */
  update: (uuid: string, data: CallScheduleUpdate) =>
    voiceAiCallSchedulesUpdateCallSchedule(uuid, data),
  /** Hard delete; an in-flight batch is left alone. */
  remove: (uuid: string) => voiceAiCallSchedulesDeleteCallSchedule(uuid),
  /** Places the calls NOW — returns the batch; 409 while the previous run is still going. */
  runNow: (uuid: string) => voiceAiCallSchedulesRunCallScheduleNow(uuid),
};
