import {
  assistantFormValuesToUpdate,
  type AssistantFormValues,
  normalizeVapiVersion,
} from "./assistant-form-schema";
import type { VoiceAssistantUpdate } from "./types";
import { transcriberSupports } from "./transcriber-capabilities";

type Obj = Record<string, unknown>;

/** Drops null/undefined values; returns undefined when nothing is left. */
function compact(o: Obj): Obj | undefined {
  const out: Obj = {};
  for (const [k, v] of Object.entries(o)) if (v !== null && v !== undefined) out[k] = v;
  return Object.keys(out).length ? out : undefined;
}

/**
 * Inline (transient) Vapi assistant for the Web SDK's `vapi.start(...)`,
 * built from the draft form — the inverse of `provider-config.ts`, using the
 * exact shape the backend writes (verified against dev on 2026-08-27 by
 * creating a full-field assistant and reading its config back).
 *
 * Client-side test call: `{{vars}}` aren't rendered and there is no tool
 * webhook, so it exercises prompt, voice and transcriber — not tools. The
 * draft is used as-is, so an unpublished edit is what you hear.
 */
export function toVapiWebAssistant(values: AssistantFormValues): Obj | null {
  if (values.provider !== "vapi") return null;
  const v: VoiceAssistantUpdate = assistantFormValuesToUpdate(values);

  const transcriberProvider = v.transcriber_provider ?? undefined;
  // Vapi's own transcriber keys its model as `version` (catalog model_field).
  const transcriberModelKey = transcriberProvider === "vapi" ? "version" : "model";
  const voiceProvider = v.voice_provider || "vapi";
  const voiceModelKey = voiceProvider === "vapi" ? "version" : "model";
  // `assistantFormValuesToUpdate` already normalised a hand-typed "v2" to
  // Vapi's `1 | 2 | latest`; kept here too for a draft that skips it.
  const voiceModel = voiceProvider === "vapi" ? normalizeVapiVersion(v.voice_model) : v.voice_model;

  const transcriptionEndpointing = compact({
    onPunctuationSeconds: v.on_punctuation_seconds,
    onNoPunctuationSeconds: v.on_no_punctuation_seconds,
    onNumberSeconds: v.on_number_seconds,
  });

  const assistant: Obj = {
    name: values.name,
    model: compact({
      provider: v.model_provider,
      model: v.model,
      messages: v.system_prompt ? [{ role: "system", content: v.system_prompt }] : undefined,
      temperature: v.temperature,
      maxTokens: v.max_tokens,
      numFastTurns: v.num_fast_turns,
      promptCacheRetention: v.prompt_cache_retention,
      promptCacheKey: v.prompt_cache_key,
      toolStrictCompatibilityMode: v.tool_strict_compatibility_mode,
    }),
    voice: v.voice_id
      ? compact({
          provider: voiceProvider,
          voiceId: v.voice_id,
          [voiceModelKey]: voiceModel,
          language: v.voice_language,
          speed: v.voice_speed,
          cachingEnabled: v.voice_caching_enabled,
          fallbackPlan: v.voice_fallbacks?.length
            ? {
                voices: v.voice_fallbacks.map((f) =>
                  compact({
                    provider: f.voice_provider,
                    voiceId: f.voice_id,
                    [f.voice_provider === "vapi" ? "version" : "model"]: f.voice_model,
                  }),
                ),
              }
            : undefined,
          ...(v.voice_options ?? {}),
        })
      : undefined,
    transcriber: transcriberProvider
      ? compact({
          provider: transcriberProvider,
          [transcriberModelKey]: v.transcriber_model,
          language: v.transcriber_language,
          // Per-provider keys (`transcriber-capabilities.ts`): Vapi rejects
          // the whole assistant when a key from another provider's schema is
          // present, so each is sent only where it is accepted.
          keywords: transcriberSupports(transcriberProvider, "keywords")
            ? v.transcriber_keywords
            : undefined,
          smartFormat:
            transcriberSupports(transcriberProvider, "smartFormat") && v.transcriber_smart_format
              ? true
              : undefined,
          numerals:
            transcriberSupports(transcriberProvider, "numerals") && v.transcriber_numerals
              ? true
              : undefined,
          endpointing: transcriberSupports(transcriberProvider, "endpointing")
            ? v.transcriber_endpointing_ms
            : undefined,
          confidenceThreshold: transcriberSupports(transcriberProvider, "confidenceThreshold")
            ? v.transcriber_confidence_threshold
            : undefined,
          fallbackPlan: v.transcriber_fallbacks?.length
            ? {
                transcribers: v.transcriber_fallbacks.map((f) =>
                  compact({
                    provider: f.transcriber_provider,
                    [f.transcriber_provider === "vapi" ? "version" : "model"]: f.transcriber_model,
                    language: f.transcriber_language,
                  }),
                ),
              }
            : undefined,
          ...(v.transcriber_options ?? {}),
        })
      : undefined,
    firstMessage: v.first_message ?? undefined,
    firstMessageMode: v.first_message_mode ?? undefined,
    firstMessageInterruptionsEnabled: v.first_message_interruptions_enabled ?? undefined,
    startSpeakingPlan: compact({
      waitSeconds: v.start_speaking_wait_seconds,
      smartEndpointingPlan:
        v.smart_endpointing && v.smart_endpointing !== "off"
          ? { provider: v.smart_endpointing }
          : undefined,
      transcriptionEndpointingPlan: transcriptionEndpointing,
    }),
    stopSpeakingPlan: compact({
      numWords: v.stop_speaking_num_words,
      voiceSeconds: v.stop_speaking_voice_seconds,
      backoffSeconds: v.stop_speaking_backoff_seconds,
    }),
    maxDurationSeconds: v.max_duration_seconds ?? undefined,
    endCallMessage: v.end_call_message ?? undefined,
    endCallPhrases: v.end_call_phrases ?? undefined,
    voicemailDetection:
      v.voicemail_detection && v.voicemail_detection !== "off"
        ? { provider: v.voicemail_detection }
        : undefined,
    voicemailMessage: v.voicemail_message ?? undefined,
    backgroundSound: v.background_sound ?? undefined,
    backgroundSpeechDenoisingPlan:
      v.background_denoising_enabled != null
        ? { smartDenoisingPlan: { enabled: v.background_denoising_enabled } }
        : undefined,
    keypadInputPlan: v.keypad_input_enabled
      ? compact({
          enabled: true,
          timeoutSeconds: v.keypad_input_timeout_seconds,
          delimiters: v.keypad_input_delimiters,
        })
      : undefined,
    artifactPlan: compact({
      recordingEnabled: v.recording_enabled,
      recordingFormat: v.recording_format,
      videoRecordingEnabled: v.video_recording_enabled,
      transcriptPlan: v.transcript_enabled != null ? { enabled: v.transcript_enabled } : undefined,
      loggingEnabled: v.logging_enabled,
    }),
    clientMessages: v.client_messages ?? undefined,
    serverMessages: v.server_messages ?? undefined,
    server: compact({
      url: v.server_url,
      timeoutSeconds: v.server_timeout_seconds,
      headers: v.server_headers,
    }),
    ...(v.provider_config ?? {}),
  };

  return compact(assistant) ?? null;
}
