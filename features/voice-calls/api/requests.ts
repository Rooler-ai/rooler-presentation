/** Thin wrappers over generated voice-ai calls endpoints. */
import {
  voiceAiGetCall,
  voiceAiGetCallTranscript,
  voiceAiHangUpCall,
  voiceAiListAssistantCalls,
  voiceAiListBatchCallLogs,
  voiceAiListCalls,
} from "@/shared/api/generated/voice-ai/voice-ai";
import type {
  VoiceAiListAssistantCallsParams,
  VoiceAiListBatchCallLogsParams,
  VoiceAiListCallsParams,
} from "@/shared/api/generated/models";

export const voiceCallsApi = {
  /** Unified envelope (`filters` / `sort` / `search` / `page` / `limit`, ≤ 100). */
  list: (params?: VoiceAiListCallsParams) => voiceAiListCalls(params),
  listForAssistant: (assistantUuid: string, params?: VoiceAiListAssistantCallsParams) =>
    voiceAiListAssistantCalls(assistantUuid, params),
  /** One batch's child calls — same envelope and `/voice/calls/query-config` contract. */
  listForBatch: (batchUuid: string, params?: VoiceAiListBatchCallLogsParams) =>
    voiceAiListBatchCallLogs(batchUuid, params),
  get: (uuid: string) => voiceAiGetCall(uuid),
  hangUp: (uuid: string) => voiceAiHangUpCall(uuid),
  transcript: (uuid: string) => voiceAiGetCallTranscript(uuid),
};
