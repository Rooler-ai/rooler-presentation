import {
  formatLatencyMs,
  type ModelMetrics,
  type ProviderModelEntry,
  type TranscriberMetrics,
  type VoiceAiOptionsResponse,
  type VoiceModelMetrics,
} from "@/entities/voice-assistant";

import type { LegOverride, PipelineLeg } from "./pipeline-estimates";

/**
 * Resolves what the three pipeline legs are actually pointing at in the
 * catalog, so the summary cards and the cost/latency bars read one source.
 *
 * Two things it deliberately does NOT do:
 *  - convert `$/M tokens` or `$/M chars` into `$/min`. That needs an invented
 *    tokens-per-minute rate; the estimator's published-list-price tiers own
 *    those legs and say so (`costIsEstimated`).
 *  - substitute a zero for an unpublished metric. Only ~90 of 233 LLMs carry
 *    metrics at all; a missing figure stays `null` and the card renders "—".
 */

const findProviderModel = (
  providers: readonly { provider: string; models: ProviderModelEntry[] }[] | undefined,
  provider: string,
  modelId: string,
): ProviderModelEntry | undefined =>
  providers
    ?.find((p) => p.provider === provider)
    ?.models.find((m) => m.id === modelId || m.label === modelId);

const asTranscriberMetrics = (
  metrics: VoiceModelMetrics | TranscriberMetrics | null | undefined,
): TranscriberMetrics | null =>
  metrics && "wer" in metrics ? (metrics as TranscriberMetrics) : (metrics ?? null);

const asVoiceMetrics = (
  metrics: VoiceModelMetrics | TranscriberMetrics | null | undefined,
): VoiceModelMetrics | null =>
  metrics && "humanness" in metrics ? (metrics as VoiceModelMetrics) : (metrics ?? null);

/**
 * Card cells carry their own caption ("Intelligence"), so the value must not
 * repeat it — `formatScore`/`formatWer` are for the pickers' chip strips,
 * where the number travels without a caption. Missing stays null; the card
 * renders "—" rather than a zero that would read as "unintelligent".
 */
const bareScore = (value: number | null | undefined): string | null =>
  value === null || value === undefined || !Number.isFinite(value)
    ? null
    : String(Math.round(value));

const barePercent = (fraction: number | null | undefined): string | null =>
  fraction === null || fraction === undefined || !Number.isFinite(fraction)
    ? null
    : `${(fraction * 100).toFixed(1)}%`;

export interface LegSummary {
  /** Display name of the picked item, e.g. "Nova 3" / "GPT-4.1" / "Elliot". */
  label: string | null;
  /** Provider label for the second line, e.g. "Deepgram" / "OpenAI" / "Vapi". */
  provider: string | null;
  /** The leg's third metric, already formatted — null when unpublished. */
  quality: string | null;
  /** Latency straight from the catalog, formatted; null when unpublished. */
  latency: string | null;
}

export interface CatalogResolution {
  summaries: Partial<Record<PipelineLeg, LegSummary>>;
  /** Fed to `estimatePipeline` — real figures that beat the tier table. */
  overrides: Partial<Record<PipelineLeg, LegOverride>>;
}

export interface PipelineSelection {
  model: string;
  transcriberProvider: string;
  transcriberModel: string;
  voiceProvider: string;
  voiceModel: string;
  voiceId: string;
}

export function resolveCatalog(
  options: VoiceAiOptionsResponse | undefined,
  selection: PipelineSelection,
): CatalogResolution {
  const summaries: CatalogResolution["summaries"] = {};
  const overrides: CatalogResolution["overrides"] = {};

  // ── Model ───────────────────────────────────────────────────────────────
  const modelEntry = options?.models.find((m) => m.id === selection.model);
  const modelMetrics: ModelMetrics | null = modelEntry?.metrics ?? null;
  if (selection.model) {
    summaries.model = {
      label: modelEntry?.label ?? selection.model,
      provider: modelEntry?.model_provider ?? null,
      quality: bareScore(modelMetrics?.intelligence),
      latency: formatLatencyMs(modelMetrics?.latency_ms),
    };
    // Latency is a real published figure; cost stays on the tier table
    // because the catalog prices tokens, not minutes.
    if (modelMetrics?.latency_ms != null) {
      overrides.model = {
        latencyMs: modelMetrics.latency_ms,
        label: modelEntry?.label,
        source: `${modelEntry?.model_provider ?? "Provider"} catalog`,
      };
    }
  }

  // ── Transcriber ─────────────────────────────────────────────────────────
  const transcriberEntry = findProviderModel(
    options?.transcriber_providers,
    selection.transcriberProvider,
    selection.transcriberModel,
  );
  const transcriberMetrics = asTranscriberMetrics(transcriberEntry?.metrics);
  if (selection.transcriberProvider || selection.transcriberModel) {
    const providerLabel =
      options?.transcriber_providers?.find((p) => p.provider === selection.transcriberProvider)
        ?.label ?? selection.transcriberProvider;
    summaries.transcriber = {
      label: transcriberEntry?.label ?? selection.transcriberModel ?? null,
      provider: providerLabel || null,
      quality: barePercent(transcriberMetrics?.wer),
      latency: formatLatencyMs(transcriberMetrics?.latency_ms),
    };
    // `cost_per_1k_min` → `$/min` is an exact division, no assumption — the
    // one leg whose cost the catalog can actually settle.
    overrides.transcriber = {
      latencyMs: transcriberMetrics?.latency_ms ?? undefined,
      costPerMin:
        transcriberMetrics?.cost_per_1k_min != null
          ? transcriberMetrics.cost_per_1k_min / 1000
          : undefined,
      label: transcriberEntry?.label,
      source: providerLabel ? `${providerLabel} catalog` : undefined,
    };
  }

  // ── Voice ───────────────────────────────────────────────────────────────
  const voiceModelEntry = findProviderModel(
    options?.voice_providers,
    selection.voiceProvider,
    selection.voiceModel,
  );
  const voiceMetrics = asVoiceMetrics(voiceModelEntry?.metrics);
  const voiceEntry = options?.voices.find((v) => v.id === selection.voiceId);
  if (selection.voiceProvider || selection.voiceId) {
    const providerLabel =
      options?.voice_providers?.find((p) => p.provider === selection.voiceProvider)?.label ??
      selection.voiceProvider;
    summaries.voice = {
      label: voiceEntry?.label ?? selection.voiceId ?? null,
      provider: providerLabel || null,
      quality: bareScore(voiceMetrics?.humanness),
      latency: formatLatencyMs(voiceMetrics?.latency_ms),
    };
    if (voiceMetrics?.latency_ms != null) {
      overrides.voice = {
        latencyMs: voiceMetrics.latency_ms,
        source: providerLabel ? `${providerLabel} catalog` : undefined,
      };
    }
  }

  return { summaries, overrides };
}
