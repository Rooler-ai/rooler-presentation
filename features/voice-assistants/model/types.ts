/**
 * Type seam for Voice Assistants. UI imports from here, never from `generated/`
 * directly (adapter boundary — see architecture ADRs).
 */
import type {
  AssistantSettingsRead,
  Provider,
  VoiceAssistantCreate,
  VoiceAssistantDetail,
  VoiceAssistantRead,
  VoiceAssistantSummary,
  VoiceAssistantUpdate,
} from "@/shared/api/generated/models";

export type {
  /** `GET /assistants/{uuid}/settings` — every tuning knob, write-API names. */
  AssistantSettingsRead,
  Provider,
  VoiceAssistantCreate,
  /** `GET /assistants/{uuid}` — prompt, first message, resolved model/voice/transcriber. */
  VoiceAssistantDetail,
  /** POST/PATCH echo only — carries the raw provider-shaped `config`. */
  VoiceAssistantRead,
  /** `GET /assistants` list row. */
  VoiceAssistantSummary,
  VoiceAssistantUpdate,
};

export type FirstMessageMode = NonNullable<VoiceAssistantCreate["first_message_mode"]>;
export type VoicemailDetection = NonNullable<VoiceAssistantCreate["voicemail_detection"]>;
export type SmartEndpointing = NonNullable<VoiceAssistantCreate["smart_endpointing"]>;
export type PromptCacheRetention = NonNullable<VoiceAssistantCreate["prompt_cache_retention"]>;
export type RecordingFormat = NonNullable<VoiceAssistantCreate["recording_format"]>;
export type KeypadDelimiter = NonNullable<VoiceAssistantCreate["keypad_input_delimiters"]>[number];

export const FIRST_MESSAGE_MODES: { value: FirstMessageMode; label: string }[] = [
  { value: "assistant-speaks-first", label: "Assistant speaks first" },
  {
    value: "assistant-speaks-first-with-model-generated-message",
    label: "Assistant speaks first (LLM-generated)",
  },
  { value: "assistant-waits-for-user", label: "Wait for user" },
];

/**
 * Which platform runs the assistant. Derived from the generated `Provider`
 * enum so a backend addition shows up here instead of being silently missing
 * from the picker.
 */
export const PROVIDERS: { value: Provider; label: string }[] = [
  { value: "vapi", label: "VAPI" },
  { value: "livekit", label: "LiveKit" },
];

export const VOICEMAIL_DETECTION: { value: VoicemailDetection; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "google", label: "Google" },
  { value: "openai", label: "OpenAI" },
  { value: "twilio", label: "Twilio" },
  { value: "vapi", label: "VAPI" },
];

export const SMART_ENDPOINTING_MODES: { value: SmartEndpointing; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "vapi", label: "VAPI" },
  { value: "livekit", label: "LiveKit" },
];

export const PROMPT_CACHE_RETENTIONS: { value: PromptCacheRetention; label: string }[] = [
  { value: "in_memory", label: "In memory" },
  { value: "24h", label: "24 hours" },
];

export const RECORDING_FORMATS: { value: RecordingFormat; label: string }[] = [
  { value: "wav;l16", label: "WAV (L16)" },
  { value: "mp3", label: "MP3" },
];

export const BACKGROUND_SOUNDS: { value: "off" | "office"; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "office", label: "Office" },
];

/**
 * Spoken languages offered for the transcriber and the voice, as BCP-47 tags.
 *
 * A curated list, not the providers' full matrix: the catalog publishes no
 * language set of its own, and every provider supports a different slice, so
 * this covers what a US carrier actually dispatches in. The empty value means
 * "whatever the provider defaults to" — the field's own default.
 *
 * A stored tag outside this list still shows and still saves (the pickers
 * append the current value), so an exotic locale set elsewhere is never
 * silently dropped.
 */
export const SPOKEN_LANGUAGES: { value: string; label: string }[] = [
  { value: "", label: "Provider default" },
  { value: "en", label: "English" },
  { value: "en-US", label: "English (US)" },
  { value: "en-GB", label: "English (UK)" },
  { value: "es", label: "Spanish" },
  { value: "es-419", label: "Spanish (Latin America)" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "it", label: "Italian" },
  { value: "pt", label: "Portuguese" },
  { value: "pt-BR", label: "Portuguese (Brazil)" },
  { value: "nl", label: "Dutch" },
  { value: "pl", label: "Polish" },
  { value: "ru", label: "Russian" },
  { value: "uk", label: "Ukrainian" },
  { value: "ro", label: "Romanian" },
  { value: "tr", label: "Turkish" },
  { value: "ar", label: "Arabic" },
  { value: "hi", label: "Hindi" },
  { value: "zh", label: "Chinese (Mandarin)" },
  { value: "ja", label: "Japanese" },
  { value: "ko", label: "Korean" },
  { value: "vi", label: "Vietnamese" },
];
