/**
 * Pure formatting helpers for the fuel feature.
 */

export function formatPrice(price: number | null | undefined): string {
  // Not just null/undefined: a NaN price (an unparsed import cell, a division
  // by a zero gallon count) would render as "$NaN/gal", and ±Infinity as
  // "$Infinity/gal". Zero is a real price and still formats.
  if (price == null || !Number.isFinite(price)) return "—";
  return `$${price.toFixed(3)}/gal`;
}

export function formatUpdatedAt(dateStr: string): string {
  if (!dateStr) return "—";
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHrs < 1) return "Just now";
    if (diffHrs < 24) return `${diffHrs}h ago`;
    const diffDays = Math.floor(diffHrs / 24);
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return "—";
  }
}

const CHAIN_LABELS: Record<string, string> = {
  loves: "Love's",
  pilot: "Pilot",
  ta: "TA",
  flying_j: "Flying J",
  speedway: "Speedway",
  kwik_trip: "Kwik Trip",
};

export function chainLabel(chain: string): string {
  return CHAIN_LABELS[chain?.toLowerCase()] ?? chain;
}
