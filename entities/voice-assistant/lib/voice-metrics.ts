/**
 * Null-safe display formatters for catalog metrics (§2.1). Metrics are null
 * when unpublished — every formatter returns `null` then, and callers must
 * render nothing (never a zero).
 */

function isMissing(value: number | null | undefined): value is null | undefined {
  return value === null || value === undefined || !Number.isFinite(value);
}

/** Dollar amount AS-IS ("costs as-is" rule): "$2", "$4.90" — but never round
 * away sub-cent per-1M rates ("$0.075", not "$0.07"). */
function formatDollars(value: number): string {
  if (Number.isInteger(value)) return `$${value}`;
  // toFixed only when it loses nothing; otherwise print the raw number.
  return Number(value.toFixed(2)) === value ? `$${value.toFixed(2)}` : `$${value}`;
}

/** 687 → "690ms" (rounded to the nearest 10ms). */
export function formatLatencyMs(value: number | null | undefined): string | null {
  if (isMissing(value)) return null;
  return `${Math.round(value / 10) * 10}ms`;
}

/** Fraction → percent, one decimal: 0.023 → "2.3% WER". */
export function formatWer(value: number | null | undefined): string | null {
  if (isMissing(value)) return null;
  return `${(value * 100).toFixed(1)}% WER`;
}

/** Rounded score with its label: (19.6, "Intelligence") → "20 Intelligence". */
export function formatScore(value: number | null | undefined, label: string): string | null {
  if (isMissing(value)) return null;
  return `${Math.round(value)} ${label}`;
}

/** LLM token pricing: {input: 2, output: 8} → "$2/M in · $8/M out". */
export function formatCostPer1mTokens(
  cost: { input?: number | null; output?: number | null } | null | undefined,
): string | null {
  if (!cost) return null;
  const parts: string[] = [];
  if (!isMissing(cost.input)) parts.push(`${formatDollars(cost.input)}/M in`);
  if (!isMissing(cost.output)) parts.push(`${formatDollars(cost.output)}/M out`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** TTS pricing: 50 → "$50/M chars". */
export function formatCostPer1mChars(value: number | null | undefined): string | null {
  if (isMissing(value)) return null;
  return `${formatDollars(value)}/M chars`;
}

/** STT pricing: 4.9 → "$4.90/1k min". */
export function formatCostPer1kMin(value: number | null | undefined): string | null {
  if (isMissing(value)) return null;
  return `${formatDollars(value)}/1k min`;
}

/** Context window: 1047576 → "1M ctx", 128000 → "128k ctx". */
export function formatContextLength(value: number | null | undefined): string | null {
  if (isMissing(value)) return null;
  if (value >= 1_000_000) return `${Math.round(value / 1_000_000)}M ctx`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k ctx`;
  return `${Math.round(value)} ctx`;
}
