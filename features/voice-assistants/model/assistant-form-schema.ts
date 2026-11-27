import { z } from "zod";
import { transcriberSupports } from "./transcriber-capabilities";

import type { ProviderCapabilities } from "@/entities/voice-assistant";

import { flattenAssistantConfig } from "./provider-config";
import type {
  AssistantSettingsRead,
  FirstMessageMode,
  VoicemailDetection,
  VoiceAssistantCreate,
  VoiceAssistantDetail,
  VoiceAssistantUpdate,
  VoiceAssistantRead,
} from "./types";

/**
 * Create/edit form for a Voice AI assistant. Covers every scalar knob of
 * VoiceAssistantCreate; extraction_schema stays in its dedicated editor.
 * Numerics are validated strings (empty = "unset" → null in the payload);
 * free-form JSON payloads (voice/transcriber options, server headers,
 * provider config) are textarea strings validated as JSON objects.
 */
const INT_RE = /^\d+$/;
const numericString = z
  .string()
  .refine((v) => !v.trim() || (INT_RE.test(v.trim()) && Number(v) >= 0), {
    message: "Must be a whole number",
  })
  .default("");

/** Whole number within [min, max]; empty = unset. */
const intString = (min: number, max: number) =>
  z
    .string()
    .refine(
      (v) => {
        const t = v.trim();
        if (!t) return true;
        if (!INT_RE.test(t)) return false;
        const n = Number(t);
        return n >= min && n <= max;
      },
      { message: `Must be a whole number between ${min} and ${max}` },
    )
    .default("");

/** Decimal number within [min, max]; empty = unset. */
const floatString = (min: number, max: number) =>
  z
    .string()
    .refine(
      (v) => {
        const t = v.trim();
        if (!t) return true;
        const n = Number(t);
        return Number.isFinite(n) && n >= min && n <= max;
      },
      { message: `Must be a number between ${min} and ${max}` },
    )
    .default("");

/** Empty string or a parseable JSON *object* (not array/scalar). */
const jsonObjectString = z
  .string()
  .refine(
    (v) => {
      const t = v.trim();
      if (!t) return true;
      try {
        const parsed: unknown = JSON.parse(t);
        return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed);
      } catch {
        return false;
      }
    },
    { message: "Must be a JSON object" },
  )
  .default("");

/** Like jsonObjectString, but every value must be a string (HTTP headers). */
const jsonStringMapString = z
  .string()
  .refine(
    (v) => {
      const t = v.trim();
      if (!t) return true;
      try {
        const parsed: unknown = JSON.parse(t);
        return (
          typeof parsed === "object" &&
          parsed !== null &&
          !Array.isArray(parsed) &&
          Object.values(parsed).every((x) => typeof x === "string")
        );
      } catch {
        return false;
      }
    },
    { message: "Must be a JSON object of string values" },
  )
  .default("");

/** Mirrors generated VoiceRef. */
export const voiceFallbackSchema = z.object({
  voice_provider: z.string().trim().min(1, "Provider is required").max(40),
  voice_id: z.string().trim().min(1, "Voice is required").max(200),
  voice_model: z.string().nullable().default(null),
});
export type VoiceFallbackValue = z.infer<typeof voiceFallbackSchema>;

/** Mirrors generated TranscriberRef. */
export const transcriberFallbackSchema = z.object({
  transcriber_provider: z.string().trim().min(1, "Provider is required").max(40),
  transcriber_model: z.string().nullable().default(null),
  transcriber_language: z.string().nullable().default(null),
});
export type TranscriberFallbackValue = z.infer<typeof transcriberFallbackSchema>;

export const assistantFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(255),
  provider: z.string().trim().max(20).default("vapi"),

  system_prompt: z.string().trim().min(1, "System prompt is required"),
  first_message: z.string().default(""),
  first_message_mode: z
    .enum([
      "assistant-speaks-first",
      "assistant-speaks-first-with-model-generated-message",
      "assistant-waits-for-user",
    ])
    .default("assistant-speaks-first"),
  first_message_interruptions_enabled: z.boolean().default(false),

  model: z.string().trim().max(120).default(""),
  /**
   * The catalog now lists the same model id under several providers (e.g.
   * claude-* via anthropic AND bedrock/vertex), so the id alone is ambiguous —
   * the picker writes both fields together.
   */
  model_provider: z.string().trim().max(60).default(""),
  temperature: floatString(0, 2),
  max_tokens: numericString,
  num_fast_turns: numericString,
  prompt_cache_retention: z.enum(["in_memory", "24h"]).default("in_memory"),
  prompt_cache_key: z.string().trim().default(""),
  // "off" is a form-only sentinel — the API models "off" as null.
  tool_strict_compatibility_mode: z
    .enum(["off", "strip-parameters-with-unsupported-validation", "strip-unsupported-validation"])
    .default("off"),

  voice_id: z.string().trim().max(120).default(""),
  voice_provider: z.string().trim().max(40).default(""),
  voice_model: z.string().trim().max(120).default(""),
  voice_language: z.string().trim().max(20).default(""),
  voice_speed: floatString(0.25, 2),
  voice_caching_enabled: z.boolean().default(true),
  voice_fallbacks: z.array(voiceFallbackSchema).default([]),
  voice_options_json: jsonObjectString,

  transcriber_provider: z.string().trim().max(60).default(""),
  transcriber_model: z.string().trim().max(120).default(""),
  transcriber_language: z.string().trim().max(20).default(""),
  transcriber_keywords_csv: z.string().default(""),
  transcriber_smart_format: z.boolean().default(false),
  transcriber_numerals: z.boolean().default(false),
  transcriber_endpointing_ms: intString(10, 500),
  transcriber_confidence_threshold: floatString(0, 1),
  transcriber_fallbacks: z.array(transcriberFallbackSchema).default([]),
  transcriber_options_json: jsonObjectString,

  start_speaking_wait_seconds: floatString(0, 5),
  smart_endpointing: z.enum(["off", "vapi", "livekit"]).default("off"),
  on_punctuation_seconds: floatString(0, 3),
  on_no_punctuation_seconds: floatString(0, 3),
  on_number_seconds: floatString(0, 3),
  stop_speaking_num_words: intString(0, 10),
  stop_speaking_voice_seconds: floatString(0, 0.5),
  stop_speaking_backoff_seconds: floatString(0, 10),

  goal: z.string().default(""),
  success_criteria: z.string().default(""),

  max_duration_seconds: intString(10, 43200),
  end_call_message: z.string().default(""),
  end_call_phrases_csv: z.string().default(""),

  voicemail_detection: z.enum(["off", "google", "openai", "twilio", "vapi"]).default("off"),
  voicemail_message: z.string().default(""),

  background_sound: z.enum(["off", "office"]).default("off"),
  background_denoising_enabled: z.boolean().default(false),

  /**
   * [] delimiters is meaningful ("process on timeout only"), so the on/off
   * switch lives in keypad_input_enabled — the mapper sends the array (even
   * empty) only while enabled, null otherwise.
   */
  keypad_input_enabled: z.boolean().default(false),
  keypad_input_timeout_seconds: numericString,
  keypad_input_delimiters: z.array(z.enum(["#", "*"])).default([]),

  recording_enabled: z.boolean().default(true),
  recording_format: z.enum(["wav;l16", "mp3"]).default("wav;l16"),
  video_recording_enabled: z.boolean().default(false),
  transcript_enabled: z.boolean().default(true),
  logging_enabled: z.boolean().default(true),

  client_messages_csv: z.string().default(""),
  server_messages_csv: z.string().default(""),
  server_url: z.string().trim().default(""),
  server_timeout_seconds: intString(1, 300),
  server_headers_json: jsonStringMapString,

  provider_config_json: jsonObjectString,
});

export type AssistantFormValues = z.infer<typeof assistantFormSchema>;

export function assistantDefaultValues(): AssistantFormValues {
  return {
    name: "",
    provider: "vapi",
    system_prompt: "",
    first_message: "",
    first_message_mode: "assistant-speaks-first",
    first_message_interruptions_enabled: false,
    model: "",
    model_provider: "",
    temperature: "",
    max_tokens: "",
    num_fast_turns: "",
    prompt_cache_retention: "in_memory",
    prompt_cache_key: "",
    tool_strict_compatibility_mode: "off",
    voice_id: "",
    voice_provider: "",
    voice_model: "",
    voice_language: "",
    voice_speed: "",
    voice_caching_enabled: true,
    voice_fallbacks: [],
    voice_options_json: "",
    transcriber_provider: "",
    transcriber_model: "",
    transcriber_language: "",
    transcriber_keywords_csv: "",
    transcriber_smart_format: false,
    transcriber_numerals: false,
    transcriber_endpointing_ms: "",
    transcriber_confidence_threshold: "",
    transcriber_fallbacks: [],
    transcriber_options_json: "",
    start_speaking_wait_seconds: "",
    smart_endpointing: "off",
    on_punctuation_seconds: "",
    on_no_punctuation_seconds: "",
    on_number_seconds: "",
    stop_speaking_num_words: "",
    stop_speaking_voice_seconds: "",
    stop_speaking_backoff_seconds: "",
    goal: "",
    success_criteria: "",
    max_duration_seconds: "",
    end_call_message: "",
    end_call_phrases_csv: "",
    voicemail_detection: "off",
    voicemail_message: "",
    background_sound: "off",
    background_denoising_enabled: false,
    keypad_input_enabled: false,
    keypad_input_timeout_seconds: "",
    keypad_input_delimiters: [],
    recording_enabled: true,
    recording_format: "wav;l16",
    video_recording_enabled: false,
    transcript_enabled: true,
    logging_enabled: true,
    client_messages_csv: "",
    server_messages_csv: "",
    server_url: "",
    server_timeout_seconds: "",
    server_headers_json: "",
    provider_config_json: "",
  };
}

/**
 * §4.1 — fields to clear when the VOICE provider changes; voice_model /
 * options / fallbacks are provider-specific. The UI wave spreads this into
 * form.reset / setValue calls.
 */
export function voiceProviderSpecificResets(): Partial<AssistantFormValues> {
  return {
    voice_model: "",
    voice_options_json: "",
    voice_fallbacks: [],
  };
}

/** §4.1 — fields to clear when the TRANSCRIBER provider changes. */
/**
 * Vapi's own voice / transcriber "model" is a `version` and must be one of
 * `1 | 2 | latest`. A "v1" typed by hand or left by an older preset is
 * forwarded verbatim by the backend and Vapi rejects the whole call
 * (`assistant.voice.version must be one of the following values: 1, 2, latest`)
 * — so it is normalised at every write: publish and the browser test call.
 */
export function normalizeVapiVersion<T extends string | null | undefined>(model: T): T {
  return (model ? model.replace(/^v(?=\d+$)/i, "") : model) as T;
}

export function transcriberProviderSpecificResets(): Partial<AssistantFormValues> {
  return {
    transcriber_model: "",
    transcriber_options_json: "",
    transcriber_fallbacks: [],
    // Per-provider keys (see `transcriber-capabilities.ts`): left over from
    // the previous provider they would be published under the new one and
    // Vapi would reject the call ("property endpointing should not exist").
    transcriber_keywords_csv: "",
    transcriber_smart_format: false,
    transcriber_numerals: false,
    transcriber_endpointing_ms: "",
    transcriber_confidence_threshold: "",
  };
}

const asEnum = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

/** The identity fields every read shape carries alongside the flat tuning keys. */
interface AssistantIdentity {
  name: string;
  provider: string;
  goal?: string | null;
  success_criteria?: string | null;
}

/**
 * Prefill from a fetched assistant (edit mode): the core detail plus its
 * `/settings` sibling. Settings use the write API's names, so they pass
 * straight through; the detail contributes the prompt, first message and
 * the resolved model / voice / transcriber ids. Settings may still be in
 * flight — the detail alone seeds what it can.
 */
export function assistantValuesFromApi(
  a: VoiceAssistantDetail,
  settings: AssistantSettingsRead | undefined,
): AssistantFormValues {
  return valuesFromFlat(a, {
    ...(settings ?? {}),
    system_prompt: a.system_prompt,
    first_message: a.first_message,
    model: a.model?.id,
    model_provider: a.model?.model_provider ?? settings?.model_provider,
    voice_id: a.voice?.id,
    voice_provider: a.voice?.voice_provider ?? settings?.voice_provider,
    voice_model: a.voice?.voice_model ?? settings?.voice_model,
    transcriber_provider: a.transcriber?.provider ?? settings?.transcriber_provider,
    transcriber_model: a.transcriber?.model ?? settings?.transcriber_model,
  });
}

/**
 * Prefill from a POST/PATCH echo, which still carries the raw provider-shaped
 * `config` — flattened back to the write API's names.
 */
export function assistantValuesFromEcho(a: VoiceAssistantRead): AssistantFormValues {
  return valuesFromFlat(a, flattenAssistantConfig(a.config));
}

function valuesFromFlat(a: AssistantIdentity, cfg: Record<string, unknown>): AssistantFormValues {
  const asStr = (v: unknown) => (typeof v === "string" ? v : "");
  const asBool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
  const asNumStr = (v: unknown) => (typeof v === "number" ? String(v) : "");
  const asCsv = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").join(", ") : "";
  const asJsonStr = (v: unknown) =>
    v !== null && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v, null, 2) : "";
  const asMode = (v: unknown): FirstMessageMode =>
    v === "assistant-speaks-first-with-model-generated-message" || v === "assistant-waits-for-user"
      ? v
      : "assistant-speaks-first";
  const asVoicemail = (v: unknown): VoicemailDetection =>
    v === "google" || v === "openai" || v === "twilio" || v === "vapi" ? v : "off";
  const phrases = Array.isArray(cfg.end_call_phrases) ? (cfg.end_call_phrases as string[]) : [];
  const asVoiceFallbacks = (v: unknown): VoiceFallbackValue[] =>
    Array.isArray(v)
      ? v.flatMap((f) => {
          const r = f as Record<string, unknown> | null;
          return r && typeof r.voice_provider === "string" && typeof r.voice_id === "string"
            ? [
                {
                  voice_provider: r.voice_provider,
                  voice_id: r.voice_id,
                  voice_model: typeof r.voice_model === "string" ? r.voice_model : null,
                },
              ]
            : [];
        })
      : [];
  const asTranscriberFallbacks = (v: unknown): TranscriberFallbackValue[] =>
    Array.isArray(v)
      ? v.flatMap((f) => {
          const r = f as Record<string, unknown> | null;
          return r && typeof r.transcriber_provider === "string"
            ? [
                {
                  transcriber_provider: r.transcriber_provider,
                  transcriber_model:
                    typeof r.transcriber_model === "string" ? r.transcriber_model : null,
                  transcriber_language:
                    typeof r.transcriber_language === "string" ? r.transcriber_language : null,
                },
              ]
            : [];
        })
      : [];
  const asDelimiters = (v: unknown): ("#" | "*")[] =>
    Array.isArray(v) ? v.filter((x): x is "#" | "*" => x === "#" || x === "*") : [];

  return {
    name: a.name,
    provider: a.provider,
    system_prompt: asStr(cfg.system_prompt),
    first_message: asStr(cfg.first_message),
    first_message_mode: asMode(cfg.first_message_mode),
    first_message_interruptions_enabled: asBool(cfg.first_message_interruptions_enabled, false),
    model: asStr(cfg.model),
    model_provider: asStr(cfg.model_provider),
    temperature: asNumStr(cfg.temperature),
    max_tokens: asNumStr(cfg.max_tokens),
    num_fast_turns: asNumStr(cfg.num_fast_turns),
    prompt_cache_retention: asEnum(cfg.prompt_cache_retention, ["in_memory", "24h"], "in_memory"),
    prompt_cache_key: asStr(cfg.prompt_cache_key),
    tool_strict_compatibility_mode: asEnum(
      cfg.tool_strict_compatibility_mode,
      ["strip-parameters-with-unsupported-validation", "strip-unsupported-validation"],
      "off",
    ),
    voice_id: asStr(cfg.voice_id),
    voice_provider: asStr(cfg.voice_provider),
    voice_model: asStr(cfg.voice_model),
    voice_language: asStr(cfg.voice_language),
    voice_speed: asNumStr(cfg.voice_speed),
    voice_caching_enabled: asBool(cfg.voice_caching_enabled, true),
    voice_fallbacks: asVoiceFallbacks(cfg.voice_fallbacks),
    voice_options_json: asJsonStr(cfg.voice_options),
    transcriber_provider: asStr(cfg.transcriber_provider),
    transcriber_model: asStr(cfg.transcriber_model),
    transcriber_language: asStr(cfg.transcriber_language),
    transcriber_keywords_csv: asCsv(cfg.transcriber_keywords),
    transcriber_smart_format: asBool(cfg.transcriber_smart_format, false),
    transcriber_numerals: asBool(cfg.transcriber_numerals, false),
    transcriber_endpointing_ms: asNumStr(cfg.transcriber_endpointing_ms),
    transcriber_confidence_threshold: asNumStr(cfg.transcriber_confidence_threshold),
    transcriber_fallbacks: asTranscriberFallbacks(cfg.transcriber_fallbacks),
    transcriber_options_json: asJsonStr(cfg.transcriber_options),
    start_speaking_wait_seconds: asNumStr(cfg.start_speaking_wait_seconds),
    smart_endpointing: asEnum(cfg.smart_endpointing, ["off", "vapi", "livekit"], "off"),
    on_punctuation_seconds: asNumStr(cfg.on_punctuation_seconds),
    on_no_punctuation_seconds: asNumStr(cfg.on_no_punctuation_seconds),
    on_number_seconds: asNumStr(cfg.on_number_seconds),
    stop_speaking_num_words: asNumStr(cfg.stop_speaking_num_words),
    stop_speaking_voice_seconds: asNumStr(cfg.stop_speaking_voice_seconds),
    stop_speaking_backoff_seconds: asNumStr(cfg.stop_speaking_backoff_seconds),
    goal: a.goal ?? "",
    success_criteria: a.success_criteria ?? "",
    max_duration_seconds: asNumStr(cfg.max_duration_seconds),
    end_call_message: asStr(cfg.end_call_message),
    end_call_phrases_csv: phrases.join(", "),
    voicemail_detection: asVoicemail(cfg.voicemail_detection),
    voicemail_message: asStr(cfg.voicemail_message),
    background_sound: asEnum(cfg.background_sound, ["off", "office"], "off"),
    background_denoising_enabled: asBool(cfg.background_denoising_enabled, false),
    keypad_input_enabled: asBool(cfg.keypad_input_enabled, false),
    keypad_input_timeout_seconds: asNumStr(cfg.keypad_input_timeout_seconds),
    keypad_input_delimiters: asDelimiters(cfg.keypad_input_delimiters),
    recording_enabled: asBool(cfg.recording_enabled, true),
    recording_format: asEnum(cfg.recording_format, ["wav;l16", "mp3"], "wav;l16"),
    video_recording_enabled: asBool(cfg.video_recording_enabled, false),
    transcript_enabled: asBool(cfg.transcript_enabled, true),
    logging_enabled: asBool(cfg.logging_enabled, true),
    client_messages_csv: asCsv(cfg.client_messages),
    server_messages_csv: asCsv(cfg.server_messages),
    server_url: asStr(cfg.server_url),
    server_timeout_seconds: asNumStr(cfg.server_timeout_seconds),
    server_headers_json: asJsonStr(cfg.server_headers),
    provider_config_json: asJsonStr(cfg.provider_config),
  };
}

const orNull = (s: string) => (s.trim() ? s.trim() : null);
const orNumNull = (s: string) => (s.trim() ? Number(s) : null);
const csvToArray = (csv: string): string[] | null => {
  const arr = csv
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return arr.length ? arr : null;
};
const jsonOrNull = (s: string): Record<string, unknown> | null =>
  s.trim() ? (JSON.parse(s) as Record<string, unknown>) : null;

/** Always sent — identity, not platform config. */
const IDENTITY_KEYS = new Set([
  "name",
  "provider",
  "goal",
  "success_criteria",
  "extraction_schema",
]);

/**
 * What the backend's `/assistants/options → provider_capabilities` reported
 * for LiveKit on 2026-08-27 — the fallback when the catalog hasn't loaded, so
 * a publish never goes out untrimmed to the one platform known to reject
 * extra fields. Vapi has no fallback: it takes everything.
 */
export const FALLBACK_CAPABILITIES: Record<string, ProviderCapabilities> = {
  livekit: {
    supported: [
      "extraction_schema",
      "first_message",
      "first_message_mode",
      "goal",
      "max_duration_seconds",
      "model",
      "success_criteria",
      "system_prompt",
      "temperature",
      "transcriber_language",
      "transcriber_model",
      "voice_id",
      "voice_model",
      "voice_provider",
    ],
    voice_providers: ["11labs", "cartesia", "deepgram", "inworld", "rime-ai", "xai"],
    notes: "The agent worker reads a subset from room metadata.",
  },
};

/**
 * A voice provider with no voice picked. The backend fills a missing
 * `voice_id` with its bundled default (Vapi's "Elliot"), which no other
 * provider knows — the create / update then fails with "unknown voice_id
 * 'Elliot' for provider '<provider>'". Only the bundled (Vapi) voices may be
 * left to that default. Returns a user-facing reason, or null.
 */
export function missingVoiceProblem(v: AssistantFormValues): string | null {
  const provider = v.voice_provider.trim();
  if (!provider || provider === "vapi") return null;
  if (v.voice_id.trim()) return null;
  return `Choose a ${provider} voice in the Voice drawer — paste its voice id or pick one from the voice library.`;
}

/**
 * A field the platform accepts but whose VALUE it can't run — the backend
 * rejects e.g. `voice_provider=vapi` on LiveKit. Returns a user-facing
 * reason, or null when the pipeline is fine.
 */
export function platformPipelineProblem(
  v: AssistantFormValues,
  capabilities: ProviderCapabilities | undefined,
): string | null {
  if (!capabilities) return null;
  // Voice provider "" is a legacy assistant on the bundled (Vapi) voices.
  const voiceProvider = v.voice_provider || (v.voice_id ? "vapi" : "");
  if (voiceProvider && !capabilities.voice_providers.includes(voiceProvider)) {
    return `${v.provider} can't use ${voiceProvider} voices — pick a voice from ${capabilities.voice_providers.join(", ")} in the Voice drawer.`;
  }
  return null;
}

/**
 * Drops the fields a platform can't store. The form carries every knob with a
 * default, so without this a LiveKit assistant would ship Vapi-only settings
 * (recording, voicemail, keypad, …) and the backend answers 422 listing them.
 * With no capabilities loaded the payload goes out whole — the server is the
 * authority, this only pre-empts a known rejection.
 */
export function restrictToPlatform<T extends object>(
  payload: T,
  capabilities: ProviderCapabilities | undefined,
): T {
  if (!capabilities) return payload;
  const allowed = new Set(capabilities.supported);
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(payload)) {
    if (IDENTITY_KEYS.has(k) || allowed.has(k)) out[k] = val;
  }
  return out as T;
}

/** Form → create payload. */
export function assistantFormValuesToCreate(
  v: AssistantFormValues,
  capabilities?: ProviderCapabilities,
): VoiceAssistantCreate {
  return restrictToPlatform(rawCreatePayload(v), capabilities);
}

function rawCreatePayload(v: AssistantFormValues): VoiceAssistantCreate {
  return {
    name: v.name.trim(),
    provider: v.provider.trim() || undefined,
    system_prompt: v.system_prompt.trim(),
    first_message: orNull(v.first_message),
    first_message_mode: v.first_message_mode,
    first_message_interruptions_enabled: v.first_message_interruptions_enabled,
    model: v.model.trim() || undefined,
    model_provider: orNull(v.model_provider),
    temperature: orNumNull(v.temperature),
    max_tokens: orNumNull(v.max_tokens),
    num_fast_turns: orNumNull(v.num_fast_turns),
    prompt_cache_retention: v.prompt_cache_retention,
    prompt_cache_key: orNull(v.prompt_cache_key),
    tool_strict_compatibility_mode:
      v.tool_strict_compatibility_mode === "off" ? null : v.tool_strict_compatibility_mode,
    voice_id: v.voice_id.trim() || undefined,
    voice_provider: orNull(v.voice_provider),
    voice_model:
      v.voice_provider === "vapi"
        ? normalizeVapiVersion(orNull(v.voice_model))
        : orNull(v.voice_model),
    voice_language: orNull(v.voice_language),
    voice_speed: orNumNull(v.voice_speed),
    voice_caching_enabled: v.voice_caching_enabled,
    voice_fallbacks: v.voice_fallbacks.length
      ? v.voice_fallbacks.map((f) => ({
          voice_provider: f.voice_provider.trim(),
          voice_id: f.voice_id.trim(),
          voice_model:
            f.voice_provider === "vapi"
              ? normalizeVapiVersion(f.voice_model?.trim() || null)
              : f.voice_model?.trim() || null,
        }))
      : null,
    voice_options: jsonOrNull(v.voice_options_json),
    transcriber_provider: orNull(v.transcriber_provider),
    transcriber_model: orNull(v.transcriber_model),
    transcriber_language: orNull(v.transcriber_language),
    // Per-provider keys go out as their empty value when the chosen provider
    // does not take them, so a stale value from another provider is cleared
    // on the record instead of being forwarded to Vapi, which rejects it.
    transcriber_keywords: transcriberSupports(v.transcriber_provider, "keywords")
      ? csvToArray(v.transcriber_keywords_csv)
      : null,
    transcriber_smart_format:
      transcriberSupports(v.transcriber_provider, "smartFormat") && v.transcriber_smart_format,
    transcriber_numerals:
      transcriberSupports(v.transcriber_provider, "numerals") && v.transcriber_numerals,
    transcriber_endpointing_ms: transcriberSupports(v.transcriber_provider, "endpointing")
      ? orNumNull(v.transcriber_endpointing_ms)
      : null,
    transcriber_confidence_threshold: transcriberSupports(
      v.transcriber_provider,
      "confidenceThreshold",
    )
      ? orNumNull(v.transcriber_confidence_threshold)
      : null,
    transcriber_fallbacks: v.transcriber_fallbacks.length
      ? v.transcriber_fallbacks.map((f) => ({
          transcriber_provider: f.transcriber_provider.trim(),
          transcriber_model: f.transcriber_model?.trim() || null,
          transcriber_language: f.transcriber_language?.trim() || null,
        }))
      : null,
    transcriber_options: jsonOrNull(v.transcriber_options_json),
    start_speaking_wait_seconds: orNumNull(v.start_speaking_wait_seconds),
    smart_endpointing: v.smart_endpointing,
    on_punctuation_seconds: orNumNull(v.on_punctuation_seconds),
    on_no_punctuation_seconds: orNumNull(v.on_no_punctuation_seconds),
    on_number_seconds: orNumNull(v.on_number_seconds),
    stop_speaking_num_words: orNumNull(v.stop_speaking_num_words),
    stop_speaking_voice_seconds: orNumNull(v.stop_speaking_voice_seconds),
    stop_speaking_backoff_seconds: orNumNull(v.stop_speaking_backoff_seconds),
    goal: orNull(v.goal),
    success_criteria: orNull(v.success_criteria),
    max_duration_seconds: orNumNull(v.max_duration_seconds),
    end_call_message: orNull(v.end_call_message),
    end_call_phrases: csvToArray(v.end_call_phrases_csv),
    voicemail_detection: v.voicemail_detection,
    voicemail_message: orNull(v.voicemail_message),
    background_sound: v.background_sound,
    background_denoising_enabled: v.background_denoising_enabled,
    keypad_input_enabled: v.keypad_input_enabled,
    keypad_input_timeout_seconds: v.keypad_input_enabled
      ? orNumNull(v.keypad_input_timeout_seconds)
      : null,
    // Enabled → send the array as-is: [] means "process on timeout only".
    keypad_input_delimiters: v.keypad_input_enabled ? v.keypad_input_delimiters : null,
    recording_enabled: v.recording_enabled,
    recording_format: v.recording_format,
    video_recording_enabled: v.video_recording_enabled,
    transcript_enabled: v.transcript_enabled,
    logging_enabled: v.logging_enabled,
    client_messages: csvToArray(v.client_messages_csv),
    server_messages: csvToArray(v.server_messages_csv),
    server_url: orNull(v.server_url),
    server_timeout_seconds: orNumNull(v.server_timeout_seconds),
    server_headers: jsonOrNull(v.server_headers_json) as { [key: string]: string } | null,
    provider_config: jsonOrNull(v.provider_config_json),
  };
}

/** Form → update payload. Same shape server-side. */
export function assistantFormValuesToUpdate(
  v: AssistantFormValues,
  capabilities?: ProviderCapabilities,
): VoiceAssistantUpdate {
  // `provider` is create-only; the update schema has no such field.
  const { provider: _provider, ...rest } = assistantFormValuesToCreate(v, capabilities);
  return rest as VoiceAssistantUpdate;
}
