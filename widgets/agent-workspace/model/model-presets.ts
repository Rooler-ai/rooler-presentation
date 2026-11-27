import type { VoiceAiOptionsResponse } from "@/entities/voice-assistant";

/**
 * One-click pipelines for the three axes a dispatcher actually trades off:
 * speed, brains and price. A preset sets ALL THREE legs — transcriber, model
 * and voice — the way the Vapi dashboard's presets do.
 *
 * Each leg names CANDIDATES, best first: catalogs differ per company and per
 * release, so a preset resolves against the loaded options and takes the
 * first candidate that exists. A leg with no candidate present is left
 * untouched; a preset whose MODEL can't be resolved is dropped from the row
 * — we never write an id the backend would reject.
 */

export interface TranscriberChoice {
  provider: string;
  model: string;
  language?: string;
}
export interface ModelChoice {
  /** Match on id; provider narrows when the catalog lists the id under several. */
  id: string;
  provider?: string;
}
export interface VoiceChoice {
  provider: string;
  id: string;
  /** Version/model of the voice; matched against the provider's catalog models. */
  model?: string;
}

export interface PipelinePreset {
  id: string;
  label: string;
  description: string;
  transcribers: TranscriberChoice[];
  models: ModelChoice[];
  voices: VoiceChoice[];
}

/** What a preset would write, per leg — `null` legs stay as they are. */
export interface ResolvedPreset {
  preset: PipelinePreset;
  transcriber: TranscriberChoice | null;
  model: { id: string; provider: string };
  voice: { provider: string; id: string; model: string } | null;
}

const SONIOX_V5: TranscriberChoice = { provider: "soniox", model: "stt-rt-v5", language: "en" };
const SONIOX_V4: TranscriberChoice = { provider: "soniox", model: "stt-rt-v4", language: "en" };
const NOVA3_GENERAL: TranscriberChoice = {
  provider: "deepgram",
  model: "nova-3-general",
  language: "en",
};
const NOVA3: TranscriberChoice = { provider: "deepgram", model: "nova-3", language: "en" };
const ELLIOT: VoiceChoice = { provider: "vapi", id: "Elliot", model: "v2" };

export const PIPELINE_PRESETS: readonly PipelinePreset[] = [
  {
    id: "balanced",
    label: "Balanced",
    description: "A good default: solid reasoning at a sane price.",
    transcribers: [SONIOX_V5, SONIOX_V4, NOVA3],
    models: [{ id: "gpt-4.1", provider: "openai" }, { id: "gpt-4o" }, { id: "gpt-4.1-mini" }],
    voices: [ELLIOT],
  },
  {
    id: "high-intelligence",
    label: "High Intelligence",
    description: "The strongest reasoning available, for tricky conversations.",
    transcribers: [SONIOX_V5, SONIOX_V4, NOVA3],
    models: [
      { id: "claude-sonnet-4-6", provider: "anthropic" },
      { id: "claude-sonnet-4-5", provider: "anthropic" },
      { id: "gpt-5", provider: "openai" },
      { id: "o3" },
    ],
    voices: [ELLIOT],
  },
  {
    id: "ultra-fast",
    label: "Ultra Fast",
    description: "Lowest latency — the caller waits least.",
    transcribers: [NOVA3_GENERAL, NOVA3, SONIOX_V5],
    models: [{ id: "gpt-5", provider: "openai" }, { id: "gpt-4.1-nano" }, { id: "gpt-4o-mini" }],
    voices: [ELLIOT],
  },
  {
    id: "cost-saver",
    label: "Cost Saver",
    description: "Cheapest pipeline that still holds a conversation.",
    transcribers: [SONIOX_V5, SONIOX_V4, NOVA3],
    models: [
      { id: "gpt-5-mini", provider: "openai" },
      { id: "gpt-4.1-nano" },
      { id: "gpt-4o-mini" },
    ],
    voices: [ELLIOT],
  },
] as const;

/** Exact id, else the id plus a DATED suffix ("claude-sonnet-4-6-20260217") — never a sibling ("gpt-5-mini"). */
const matchModelId = (catalogId: string, wanted: string) =>
  catalogId === wanted ||
  new RegExp(`^${wanted.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-\\d{6,8}$`).test(catalogId);

function resolveModel(
  choices: ModelChoice[],
  options: VoiceAiOptionsResponse,
): ResolvedPreset["model"] | null {
  for (const c of choices) {
    const hit =
      options.models.find(
        (m) => matchModelId(m.id, c.id) && (!c.provider || m.model_provider === c.provider),
      ) ?? options.models.find((m) => matchModelId(m.id, c.id));
    if (hit) return { id: hit.id, provider: hit.model_provider ?? "" };
  }
  return null;
}

function resolveTranscriber(
  choices: TranscriberChoice[],
  options: VoiceAiOptionsResponse,
): TranscriberChoice | null {
  for (const c of choices) {
    const p = options.transcriber_providers?.find((x) => x.provider === c.provider);
    if (p?.models.some((m) => m.id === c.model)) return c;
  }
  return null;
}

function resolveVoice(
  choices: VoiceChoice[],
  options: VoiceAiOptionsResponse,
): ResolvedPreset["voice"] {
  for (const c of choices) {
    // Only the bundled catalog is known here; other providers' voices live in
    // the paged library and can't be promised by a static preset.
    const voice = options.voices?.find(
      (v) => v.id === c.id && (v.voice_provider ?? "vapi") === c.provider,
    );
    if (!voice) continue;
    const provider = options.voice_providers?.find((p) => p.provider === c.provider);
    const versions = provider?.models ?? [];
    const model =
      versions.find((m) => c.model && (m.id === c.model || m.id === c.model.replace(/^v/, "")))
        ?.id ?? "";
    return { provider: c.provider, id: c.id, model };
  }
  return null;
}

/** What this preset would apply, or null when the catalog can't even supply its model. */
export function resolvePreset(
  preset: PipelinePreset,
  options: VoiceAiOptionsResponse | undefined,
): ResolvedPreset | null {
  if (!options?.models?.length) return null;
  const model = resolveModel(preset.models, options);
  if (!model) return null;
  return {
    preset,
    model,
    transcriber: resolveTranscriber(preset.transcribers, options),
    voice: resolveVoice(preset.voices, options),
  };
}

/** Presets that can actually be applied to this catalog, in declared order. */
export function availablePresets(options: VoiceAiOptionsResponse | undefined): ResolvedPreset[] {
  return PIPELINE_PRESETS.flatMap((preset) => {
    const resolved = resolvePreset(preset, options);
    return resolved ? [resolved] : [];
  });
}

export interface CurrentPipeline {
  transcriberProvider: string;
  transcriberModel: string;
  model: string;
  voiceProvider: string;
  voiceId: string;
}

/**
 * Which preset the current pipeline matches on every leg it sets, or null for
 * a hand-tuned one — the state the reference labels "Customized".
 */
export function detectActivePreset(
  current: CurrentPipeline,
  options: VoiceAiOptionsResponse | undefined,
): string | null {
  if (!current.model) return null;
  return (
    availablePresets(options).find(
      (r) =>
        r.model.id === current.model &&
        (!r.transcriber ||
          (r.transcriber.provider === current.transcriberProvider &&
            r.transcriber.model === current.transcriberModel)) &&
        (!r.voice ||
          (r.voice.id === current.voiceId &&
            (current.voiceProvider || "vapi") === r.voice.provider)),
    )?.preset.id ?? null
  );
}

/** "Soniox stt-rt-v5 · gpt-4.1 · Elliot" for the tooltip. */
export function describePreset(r: ResolvedPreset): string {
  return [
    r.transcriber ? `${r.transcriber.provider} ${r.transcriber.model}` : null,
    r.model.id,
    r.voice ? r.voice.id : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
