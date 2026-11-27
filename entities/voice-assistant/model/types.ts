/**
 * Voice-assistant primitives shared across features/voice-calls,
 * features/voice-batches, and entity detail views (driver, candidate, …).
 * The CRUD screens live under features/voice-assistants.
 */
export type {
  CallStatus,
  Provider,
  VoiceAssistantRead,
  VoiceAssistantSummary,
  VoiceCallRead,
  VoiceCallOwnerRead,
  TriggerCallRequest,
} from "@/shared/api/generated/models";

/**
 * Who owns an assistant: the organization (the holding owns its call scripts —
 * no company on `VoiceAssistantRead`) or the system (`is_global` templates).
 */
export type AssistantScope = "organization" | "system";
