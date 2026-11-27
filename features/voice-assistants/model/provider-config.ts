/**
 * The backend stores an assistant's `config` in the PROVIDER's native shape
 * (see `PATCH /voice/assistants/{uuid}`: "the config is reshaped per
 * provider"), not in the flat snake_case fields the write API accepts:
 *
 * - Vapi — camelCase, nested: `model.messages[role=system].content`,
 *   `firstMessage`, `voice.voiceId`, `transcriber.provider`, `artifactPlan.*`,
 *   `startSpeakingPlan.*`, `server.url`, …
 * - LiveKit — flat snake_case like the write API, except the prompt lives in
 *   `instructions`.
 *
 * Reading the flat names straight off a Vapi config yields nothing, so the
 * form showed every "shaped" field empty and each re-seed wiped it. This
 * flattens either shape back into the write API's field names so ONE mapper
 * (`assistantValuesFromApi`) serves both. Verified against dev on 2026-08-27
 * by creating an assistant with every field set and reading it back.
 */

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => v !== null && typeof v === "object" && !Array.isArray(v);
const obj = (v: unknown): Obj => (isObj(v) ? v : {});

/** Keys of a Vapi `voice` block that map to dedicated form fields. */
const VOICE_KNOWN = new Set([
  "voiceId",
  "provider",
  "model",
  "language",
  "speed",
  "cachingEnabled",
  "fallbackPlan",
  "version",
]);
/** Keys of a Vapi `transcriber` block that map to dedicated form fields. */
const TRANSCRIBER_KNOWN = new Set([
  "provider",
  "model",
  "language",
  "keywords",
  "smartFormat",
  "numerals",
  "endpointing",
  "confidenceThreshold",
  "fallbackPlan",
  "version",
]);
/** Top-level Vapi keys the backend writes itself — everything else is `provider_config`. */
const VAPI_TOP_KNOWN = new Set([
  "name",
  "variables",
  "analysisPlan",
  "brain_enabled",
  "brain_tools",
  "model",
  "voice",
  "transcriber",
  "firstMessage",
  "firstMessageMode",
  "firstMessageInterruptionsEnabled",
  "startSpeakingPlan",
  "stopSpeakingPlan",
  "maxDurationSeconds",
  "endCallMessage",
  "endCallPhrases",
  "voicemailDetection",
  "voicemailMessage",
  "backgroundSound",
  "backgroundSpeechDenoisingPlan",
  "keypadInputPlan",
  "artifactPlan",
  "clientMessages",
  "serverMessages",
  "server",
]);

const rest = (source: Obj, known: Set<string>): Obj | null => {
  const out: Obj = {};
  for (const [k, v] of Object.entries(source)) if (!known.has(k)) out[k] = v;
  return Object.keys(out).length ? out : null;
};

/** A config is Vapi-shaped when its `model` is the nested block, not a string. */
export function isVapiShapedConfig(config: unknown): config is Obj {
  return isObj(config) && (isObj(config.model) || "firstMessage" in config);
}

function flattenVapi(c: Obj): Obj {
  const model = obj(c.model);
  const voice = obj(c.voice);
  const transcriber = obj(c.transcriber);
  const artifact = obj(c.artifactPlan);
  const start = obj(c.startSpeakingPlan);
  const stop = obj(c.stopSpeakingPlan);
  const keypad = obj(c.keypadInputPlan);
  const server = obj(c.server);

  const messages = Array.isArray(model.messages) ? model.messages : [];
  const system = messages.find((m) => isObj(m) && m.role === "system") as Obj | undefined;

  const voicemail = c.voicemailDetection;
  const voiceFallbacks = obj(voice.fallbackPlan).voices;
  const transcriberFallbacks = obj(transcriber.fallbackPlan).transcribers;

  return {
    system_prompt: system?.content,
    first_message: c.firstMessage,
    first_message_mode: c.firstMessageMode,
    first_message_interruptions_enabled: c.firstMessageInterruptionsEnabled,

    model: model.model,
    model_provider: model.provider,
    temperature: model.temperature,
    max_tokens: model.maxTokens,
    num_fast_turns: model.numFastTurns,
    prompt_cache_retention: model.promptCacheRetention,
    prompt_cache_key: model.promptCacheKey,
    tool_strict_compatibility_mode: model.toolStrictCompatibilityMode,

    voice_id: voice.voiceId,
    voice_provider: voice.provider,
    // Vapi's own voices key their model as `version` (catalog `model_field`).
    voice_model: voice.version ?? voice.model,
    voice_language: voice.language,
    voice_speed: voice.speed,
    voice_caching_enabled: voice.cachingEnabled,
    voice_fallbacks: Array.isArray(voiceFallbacks)
      ? voiceFallbacks.map((f) => {
          const r = obj(f);
          return {
            voice_provider: r.provider,
            voice_id: r.voiceId,
            voice_model: r.version ?? r.model,
          };
        })
      : undefined,
    voice_options: rest(voice, VOICE_KNOWN),

    transcriber_provider: transcriber.provider,
    // The catalog's `model_field` is "version" for Vapi's own transcriber —
    // Vapi rejects `model` there — so a correctly stored block carries `version`.
    transcriber_model: transcriber.version ?? transcriber.model,
    transcriber_language: transcriber.language,
    transcriber_keywords: transcriber.keywords,
    transcriber_smart_format: transcriber.smartFormat,
    transcriber_numerals: transcriber.numerals,
    transcriber_endpointing_ms: transcriber.endpointing,
    transcriber_confidence_threshold: transcriber.confidenceThreshold,
    transcriber_fallbacks: Array.isArray(transcriberFallbacks)
      ? transcriberFallbacks.map((f) => {
          const r = obj(f);
          return {
            transcriber_provider: r.provider,
            transcriber_model: r.version ?? r.model,
            transcriber_language: r.language,
          };
        })
      : undefined,
    transcriber_options: rest(transcriber, TRANSCRIBER_KNOWN),

    start_speaking_wait_seconds: start.waitSeconds,
    smart_endpointing: obj(start.smartEndpointingPlan).provider ?? "off",
    on_punctuation_seconds: obj(start.transcriptionEndpointingPlan).onPunctuationSeconds,
    on_no_punctuation_seconds: obj(start.transcriptionEndpointingPlan).onNoPunctuationSeconds,
    on_number_seconds: obj(start.transcriptionEndpointingPlan).onNumberSeconds,
    stop_speaking_num_words: stop.numWords,
    stop_speaking_voice_seconds: stop.voiceSeconds,
    stop_speaking_backoff_seconds: stop.backoffSeconds,

    max_duration_seconds: c.maxDurationSeconds,
    end_call_message: c.endCallMessage,
    end_call_phrases: c.endCallPhrases,
    // Stored as "off" when disabled, `{ provider }` when on.
    voicemail_detection: isObj(voicemail) ? voicemail.provider : voicemail,
    voicemail_message: c.voicemailMessage,

    background_sound: c.backgroundSound,
    background_denoising_enabled: obj(obj(c.backgroundSpeechDenoisingPlan).smartDenoisingPlan)
      .enabled,

    keypad_input_enabled: keypad.enabled,
    keypad_input_timeout_seconds: keypad.timeoutSeconds,
    keypad_input_delimiters: keypad.delimiters,

    recording_enabled: artifact.recordingEnabled,
    recording_format: artifact.recordingFormat,
    video_recording_enabled: artifact.videoRecordingEnabled,
    transcript_enabled: obj(artifact.transcriptPlan).enabled,
    logging_enabled: artifact.loggingEnabled,

    client_messages: c.clientMessages,
    server_messages: c.serverMessages,
    server_url: server.url,
    server_timeout_seconds: server.timeoutSeconds,
    server_headers: server.headers,

    provider_config: rest(c, VAPI_TOP_KNOWN),
  };
}

/**
 * Flattens a stored `config` (any provider shape) into the write API's flat
 * snake_case field names. Absent fields come back `undefined`, which the
 * form mapper already treats as "unset".
 */
export function flattenAssistantConfig(config: unknown): Obj {
  if (isVapiShapedConfig(config)) return flattenVapi(config);
  const c = obj(config);
  // LiveKit keeps the write API's names, except the prompt.
  return c.system_prompt === undefined && typeof c.instructions === "string"
    ? { ...c, system_prompt: c.instructions }
    : c;
}
