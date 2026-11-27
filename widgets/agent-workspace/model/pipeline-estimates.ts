/**
 * Cost + latency estimates for a voice pipeline.
 *
 * ── Read this before trusting a number ──────────────────────────────────────
 * Our backend exposes no cost or latency telemetry: `/voice/assistants/options`
 * returns `{id, label, provider, preview_url}` and nothing else. So, exactly
 * like the vendor dashboards this screen is modelled on, these figures come
 * from a **static table of published list prices**, not from measurement.
 *
 * Consequences, all deliberate:
 *   - Every figure is rendered with a `~` and an "est." label. Never present
 *     one as billed cost.
 *   - A leg we can't match resolves to `null` and is drawn as an unknown
 *     segment; the total is then marked partial rather than silently low.
 *   - Prices move. `source` is filled in on every row so the table can be
 *     audited, and `RATES_REVIEWED` dates the whole thing.
 *
 * Replace this module wholesale with observed metrics from
 * `GET /voice/assistants/{uuid}/calls` (already live) — observed cost/duration
 * from real calls beats any list price.
 */

/** Last time a human checked these against vendor pricing pages. */
export const RATES_REVIEWED = "2026-07";

export type PipelineLeg = "transcriber" | "model" | "voice" | "platform";

interface LegRate {
  /** USD per minute of call. */
  costPerMin: number;
  /** Typical latency this leg adds to a turn, in ms. `0` = not on the turn path. */
  latencyMs: number;
  /** Vendor + plan the figure came from, so a reviewer can re-check it. */
  source: string;
}

interface RateMatcher {
  pattern: RegExp;
  label: string;
  rate: LegRate;
}

/* Matched against `"<provider> <model>"`, lowercased. First hit wins, so put
   the narrower patterns (mini / flash / turbo tiers) above their families. */

const TRANSCRIBER_RATES: RateMatcher[] = [
  {
    pattern: /deepgram|nova/,
    label: "Deepgram Nova",
    rate: { costPerMin: 0.008, latencyMs: 300, source: "Deepgram streaming, pay-as-you-go" },
  },
  {
    pattern: /assembly/,
    label: "AssemblyAI",
    rate: { costPerMin: 0.015, latencyMs: 400, source: "AssemblyAI realtime" },
  },
  {
    pattern: /whisper|openai/,
    label: "OpenAI Whisper",
    rate: { costPerMin: 0.006, latencyMs: 700, source: "OpenAI audio transcription" },
  },
  {
    pattern: /gladia|speechmatics|azure/,
    label: "Other STT",
    rate: { costPerMin: 0.012, latencyMs: 450, source: "Typical realtime STT tier" },
  },
];

const MODEL_RATES: RateMatcher[] = [
  {
    pattern: /mini|nano|haiku|flash|8b/,
    label: "Small / fast tier",
    rate: { costPerMin: 0.006, latencyMs: 400, source: "Small-model tier, ~200 tok/turn" },
  },
  {
    pattern: /gpt-4|gpt4|gpt-5|o3|o4/,
    label: "GPT frontier tier",
    rate: { costPerMin: 0.02, latencyMs: 690, source: "OpenAI frontier tier, ~200 tok/turn" },
  },
  {
    pattern: /sonnet|opus|claude/,
    label: "Claude tier",
    rate: { costPerMin: 0.028, latencyMs: 780, source: "Anthropic mid/large tier" },
  },
  {
    pattern: /gemini/,
    label: "Gemini tier",
    rate: { costPerMin: 0.008, latencyMs: 420, source: "Google Gemini tier" },
  },
  {
    pattern: /llama|mistral|groq|qwen/,
    label: "Open-weights tier",
    rate: { costPerMin: 0.004, latencyMs: 260, source: "Hosted open-weights tier" },
  },
];

const VOICE_RATES: RateMatcher[] = [
  {
    pattern: /flash|turbo/,
    label: "Low-latency TTS",
    rate: { costPerMin: 0.06, latencyMs: 300, source: "11labs Flash/Turbo tier" },
  },
  {
    pattern: /11labs|elevenlabs/,
    label: "ElevenLabs",
    rate: { costPerMin: 0.09, latencyMs: 500, source: "11labs multilingual tier" },
  },
  {
    pattern: /aura|deepgram/,
    label: "Deepgram Aura",
    rate: { costPerMin: 0.015, latencyMs: 250, source: "Deepgram Aura TTS" },
  },
  {
    pattern: /playht|play\.ht|cartesia|rime/,
    label: "Other TTS",
    rate: { costPerMin: 0.03, latencyMs: 400, source: "Typical realtime TTS tier" },
  },
  {
    pattern: /azure|openai|vapi/,
    label: "Platform TTS",
    rate: { costPerMin: 0.02, latencyMs: 490, source: "Platform-bundled TTS" },
  },
];

const PLATFORM_RATES: RateMatcher[] = [
  {
    pattern: /vapi/,
    label: "Vapi orchestration",
    rate: { costPerMin: 0.05, latencyMs: 0, source: "Vapi per-minute platform fee" },
  },
  {
    pattern: /livekit/,
    label: "LiveKit orchestration",
    rate: { costPerMin: 0.03, latencyMs: 0, source: "LiveKit agents per-minute" },
  },
];

const match = (table: RateMatcher[], haystack: string): RateMatcher | null => {
  const needle = haystack.trim().toLowerCase();
  if (!needle) return null;
  return table.find((entry) => entry.pattern.test(needle)) ?? null;
};

export interface EstimateSegment {
  leg: PipelineLeg;
  /** Rate-table entry name, or the raw config value when unmatched. */
  label: string;
  costPerMin: number | null;
  latencyMs: number | null;
  /** Where the COST came from — the two metrics can now have different
   *  provenance (a catalog latency beside a list-price cost), so they carry
   *  their own attribution rather than sharing one misleading caption. */
  source: string | null;
  latencySource: string | null;
  /** True while the figure comes from the static tier table (render with `~`);
   *  false once the catalog supplied a real per-model number. */
  costIsEstimated: boolean;
  latencyIsEstimated: boolean;
}

/**
 * Real per-model figures from `GET /voice/assistants/options`, which win over
 * the tier table. Only the metrics the catalog actually publishes are passed —
 * an absent field falls through to the table rather than being zeroed.
 */
export interface LegOverride {
  costPerMin?: number | null;
  latencyMs?: number | null;
  label?: string;
  source?: string;
}

export interface PipelineEstimate {
  segments: EstimateSegment[];
  /** USD/min summed over the legs we could price. */
  totalCostPerMin: number;
  /** ms summed over every timed leg. Platform contributes 0 — we have no
   *  orchestration figure — so this reads as the turn path's latency. */
  totalLatencyMs: number;
  /** True when at least one leg is unpriced, so the totals read as a floor. */
  isPartial: boolean;
  /** False when nothing at all matched — the strip renders its empty state. */
  hasAny: boolean;
}

export interface PipelineInput {
  transcriberProvider: string;
  transcriberModel: string;
  model: string;
  modelProvider: string;
  voiceId: string;
  voiceProvider: string;
  /** The assistant's `provider` column — vapi / livekit. */
  platform: string;
  /** Per-leg catalog overrides; see {@link LegOverride}. */
  catalog?: Partial<Record<PipelineLeg, LegOverride>>;
}

/**
 * Resolve each leg against the rate table. Unmatched legs stay in the result
 * with `null` figures so the UI can show *which* leg it couldn't price rather
 * than dropping it and understating the total.
 */
export function estimatePipeline(input: PipelineInput): PipelineEstimate {
  const legs: { leg: PipelineLeg; table: RateMatcher[]; haystack: string; fallback: string }[] = [
    {
      leg: "transcriber",
      table: TRANSCRIBER_RATES,
      haystack: `${input.transcriberProvider} ${input.transcriberModel}`,
      fallback: input.transcriberModel || input.transcriberProvider,
    },
    {
      leg: "model",
      table: MODEL_RATES,
      haystack: `${input.modelProvider} ${input.model}`,
      fallback: input.model,
    },
    {
      leg: "voice",
      table: VOICE_RATES,
      haystack: `${input.voiceProvider} ${input.voiceId}`,
      fallback: input.voiceId,
    },
    {
      leg: "platform",
      table: PLATFORM_RATES,
      haystack: input.platform,
      fallback: input.platform,
    },
  ];

  const segments: EstimateSegment[] = legs.flatMap(({ leg, table, haystack, fallback }) => {
    const hit = match(table, haystack);

    // Nothing configured for this leg at all — omit it rather than showing a
    // "not priced" segment the operator can't act on.
    if (!hit && !fallback.trim()) return [];

    const override = input.catalog?.[leg];
    const overrodeCost = override?.costPerMin != null;
    const overrodeLatency = override?.latencyMs != null;

    return [
      {
        leg,
        label: override?.label?.trim() || hit?.label || fallback.trim(),
        costPerMin: overrodeCost ? override.costPerMin! : (hit?.rate.costPerMin ?? null),
        latencyMs: overrodeLatency ? override.latencyMs! : (hit?.rate.latencyMs ?? null),
        source: overrodeCost ? (override.source ?? null) : (hit?.rate.source ?? null),
        latencySource: overrodeLatency ? (override.source ?? null) : (hit?.rate.source ?? null),
        costIsEstimated: !overrodeCost,
        latencyIsEstimated: !overrodeLatency,
      },
    ];
  });

  const totalCostPerMin = segments.reduce((sum, s) => sum + (s.costPerMin ?? 0), 0);
  const totalLatencyMs = segments.reduce((sum, s) => sum + (s.latencyMs ?? 0), 0);

  return {
    segments,
    totalCostPerMin,
    totalLatencyMs,
    isPartial: segments.some((s) => s.costPerMin === null),
    hasAny: segments.some((s) => s.costPerMin !== null),
  };
}

/** Per-leg lookup so a summary card and the bar always read the same number. */
export const segmentsByLeg = (
  estimate: PipelineEstimate,
): Partial<Record<PipelineLeg, EstimateSegment>> =>
  Object.fromEntries(estimate.segments.map((s) => [s.leg, s]));

export const formatEstimatedCost = (usdPerMin: number): string =>
  `$${usdPerMin < 0.1 ? usdPerMin.toFixed(3) : usdPerMin.toFixed(2)}`;

export const formatEstimatedLatency = (ms: number): string =>
  Math.round(ms).toLocaleString("en-US");
