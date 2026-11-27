"use client";

import type {
  ModelMetrics,
  TranscriberMetrics,
  VoiceModelMetrics,
} from "@/entities/voice-assistant";
import {
  formatContextLength,
  formatCostPer1kMin,
  formatCostPer1mChars,
  formatCostPer1mTokens,
  formatLatencyMs,
  formatScore,
  formatWer,
} from "@/entities/voice-assistant";

const isString = (v: string | null): v is string => v !== null;

/**
 * §2.1: metrics are null until published — a null object or field renders
 * NOTHING (never a zero). Only ~90 of 233 LLMs carry metrics at all.
 */
export function modelMetricParts(metrics: ModelMetrics | null | undefined): string[] {
  if (!metrics) return [];
  return [
    formatLatencyMs(metrics.latency_ms),
    formatScore(metrics.intelligence, "Intelligence"),
    formatCostPer1mTokens(metrics.cost_per_1m_tokens),
    formatContextLength(metrics.context_length),
  ].filter(isString);
}

/**
 * `ProviderModelEntry.metrics` is a voice/transcriber union — the caller says
 * which leg it is rendering, since the shapes overlap on `latency_ms`.
 */
export function providerModelMetricParts(
  kind: "voice" | "transcriber",
  metrics: VoiceModelMetrics | TranscriberMetrics | null | undefined,
): string[] {
  if (!metrics) return [];
  if (kind === "voice") {
    const m = metrics as VoiceModelMetrics;
    return [
      formatLatencyMs(m.latency_ms),
      formatScore(m.humanness, "Humanness"),
      formatCostPer1mChars(m.cost_per_1m_chars),
    ].filter(isString);
  }
  const m = metrics as TranscriberMetrics;
  return [
    formatLatencyMs(m.latency_ms),
    formatWer(m.wer),
    formatCostPer1kMin(m.cost_per_1k_min),
  ].filter(isString);
}
