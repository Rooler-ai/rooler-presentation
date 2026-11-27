/**
 * Thin wrappers over the generated Voice AI client — the organization's own
 * assistants only (org-owned: the same rows whatever `?company=` holds).
 * The super-admin `/voice/system-call-types` tag is intentionally NOT wrapped
 * here; tenant UI never calls it. If the backend surfaces globals to the
 * tenant, they arrive through `/voice/assistants` with `is_global: true`.
 */
import {
  voiceAiCreateAssistant,
  voiceAiDeleteAssistant,
  voiceAiGetAssistant,
  voiceAiGetAssistantSettings,
  voiceAiListAssistants,
  voiceAiUpdateAssistant,
} from "@/shared/api/generated/voice-ai/voice-ai";

import type { VoiceAssistantCreate, VoiceAssistantUpdate } from "../model/types";

export const voiceAssistantsApi = {
  list: () => voiceAiListAssistants(),
  get: (uuid: string) => voiceAiGetAssistant(uuid),
  getSettings: (uuid: string) => voiceAiGetAssistantSettings(uuid),
  create: (data: VoiceAssistantCreate) => voiceAiCreateAssistant(data),
  update: (uuid: string, data: VoiceAssistantUpdate) => voiceAiUpdateAssistant(uuid, data),
  remove: (uuid: string) => voiceAiDeleteAssistant(uuid),
};
