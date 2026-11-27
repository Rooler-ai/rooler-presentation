/**
 * The "vs previous period" figure every KPI card carries, in ONE place —
 * the hero, the dispatch KPI row and the fuel / toll totals used to each
 * carry their own copy, and each painted a missing baseline as a green "—".
 */

export type TrendDirection = "up" | "down" | "flat";

export interface TrendChange {
  /** "12.4%" / "0.8 pt" — the magnitude, the direction carries the sign. */
  value: string;
  trend: TrendDirection;
}

/** Below this the two periods read as the same — no arrow, no colour. */
const FLAT_BELOW = 0.05;

/**
 * Relative change of `current` over `prev`, `null` when there is nothing to
 * compare against: no previous figure, or a zero baseline a ratio cannot be
 * taken from. The caller renders `null` as "no previous period", never as a
 * green dash. The baseline's absolute value keeps a negative expense line
 * (the P&L's convention) pointing the right way.
 */
export function trendChange(
  current: number | null | undefined,
  prev: number | null | undefined,
): TrendChange | null {
  if (current == null || prev == null || prev === 0) return null;
  const pct = ((current - prev) / Math.abs(prev)) * 100;
  if (Math.abs(pct) < FLAT_BELOW) return { value: "0.0%", trend: "flat" };
  return { value: `${Math.abs(pct).toFixed(1)}%`, trend: pct > 0 ? "up" : "down" };
}

/** Margin deltas are percentage POINTS, not a relative %: "0.8 pt". */
export function trendChangePt(
  current: number | null | undefined,
  prev: number | null | undefined,
): TrendChange | null {
  if (current == null || prev == null) return null;
  const delta = current - prev;
  if (Math.abs(delta) < FLAT_BELOW) return { value: "0.0 pt", trend: "flat" };
  return { value: `${Math.abs(delta).toFixed(1)} pt`, trend: delta > 0 ? "up" : "down" };
}
