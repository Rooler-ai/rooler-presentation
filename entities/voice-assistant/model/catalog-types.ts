/**
 * Backend describes `GET /voice/assistants/options`, `GET /voice/voices` and
 * `GET /voice/voices/providers` as `unknown` in OpenAPI (no Pydantic response
 * models). These are the shapes they actually return — shimmed here so the
 * hooks and consumers stay typed.
 *
 * If the backend adds response models, orval will generate types
 * automatically and this file can go.
 */

/** Metrics for an LLM. All null-able server-side; the whole object is null when unpublished. */
export interface ModelMetrics {
  latency_ms?: number | null;
  intelligence?: number | null;
  cost_per_1m_tokens?: {
    input?: number | null;
    output?: number | null;
    cached_input?: number | null;
  } | null;
  context_length?: number | null;
  realtime?: boolean | null;
}

/** Metrics for a TTS voice model. */
export interface VoiceModelMetrics {
  latency_ms?: number | null;
  humanness?: number | null;
  humanness_elo?: number | null;
  cost_per_1m_chars?: number | null;
  per_minute_billed?: boolean | null;
}

/** Metrics for an STT (transcriber) model. `wer` is a fraction (0.023 = 2.3%). */
export interface TranscriberMetrics {
  latency_ms?: number | null;
  wer?: number | null;
  cost_per_1k_min?: number | null;
}

/**
 * Backend uses `model_provider` for models and `voice_provider` for voices;
 * we merge them into a single optional field so catalog pickers can render
 * either kind without branching.
 */
export interface VoiceAiCatalogEntry {
  id: string;
  label: string;
  model_provider?: string;
  voice_provider?: string;
  /** Short mp3 sample of the voice — omitted for models and when no sample is mirrored yet. */
  preview_url?: string | null;
  /** Short list of LLMs actually run on phone calls. Models only. */
  recommended?: boolean;
  /** null until published — render nothing, never a zero. Models only. */
  metrics?: ModelMetrics | null;
}

/** One selectable model of a voice/transcriber provider. */
export interface ProviderModelEntry {
  id: string;
  label: string;
  metrics?: VoiceModelMetrics | TranscriberMetrics | null;
}

/** A TTS or STT provider with its selectable models. */
export interface ProviderInfo {
  provider: string;
  label: string;
  /** "version" for Vapi's own voices, "model" for everyone else. */
  model_field: "model" | "version";
  models: ProviderModelEntry[];
  /** true → free-text model input instead of a dropdown. */
  accepts_custom_model: boolean;
  /** LiveKit call types can only use a subset of what Vapi accepts. */
  livekit_supported?: boolean;
}

/** What one call-type platform (vapi / livekit) can actually run. */
export interface ProviderCapabilities {
  /** Write-API field names the platform stores; anything else is rejected with 422. */
  supported: string[];
  /** TTS providers the platform can drive. */
  voice_providers: string[];
  notes?: string;
}

export interface VoiceAiOptionsResponse {
  models: VoiceAiCatalogEntry[];
  voices: VoiceAiCatalogEntry[];
  voice_providers: ProviderInfo[];
  transcriber_providers: ProviderInfo[];
  /** Keyed by call-type platform (`provider` on the assistant). */
  provider_capabilities?: Record<string, ProviderCapabilities>;
}

/** One item of the paged `GET /voice/voices` library. */
export interface VoiceLibraryVoice {
  id: string;
  voice_provider: string;
  name: string;
  label: string;
  gender: string | null;
  accent: string | null;
  language: string | null;
  language_code: string | null;
  voice_model: string | null;
  /** Mutually exclusive with `description` — render as a chip row. */
  traits: string[] | null;
  /** Mutually exclusive with `traits` — one line of text. */
  description: string | null;
  /** API-relative; resolve via `resolveApiUrl`. null → no play button. */
  preview_url: string | null;
}

export interface VoiceLibraryResponse {
  items: VoiceLibraryVoice[];
  total: number;
  limit: number;
  offset: number;
  provider: string;
}

/** One row of `GET /voice/voices/providers` (already in picker order). */
export interface VoiceLibraryProvider {
  id: string;
  label: string;
}
