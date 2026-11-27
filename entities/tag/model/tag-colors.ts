import type { CSSProperties } from "react";

/**
 * Tag color palette. Tags store a `color` string (hex); when absent we fall
 * back to a neutral swatch. Kept small and high-contrast for chip legibility.
 */
export interface TagColorSwatch {
  name: string;
  value: string;
}

export const TAG_COLOR_SWATCHES: TagColorSwatch[] = [
  { name: "Slate", value: "#64748b" },
  { name: "Red", value: "#ef4444" },
  { name: "Orange", value: "#f97316" },
  { name: "Amber", value: "#f59e0b" },
  { name: "Emerald", value: "#10b981" },
  { name: "Teal", value: "#14b8a6" },
  { name: "Blue", value: "#3b82f6" },
  { name: "Indigo", value: "#6366f1" },
  { name: "Violet", value: "#8b5cf6" },
  { name: "Pink", value: "#ec4899" },
];

export const DEFAULT_TAG_COLOR = TAG_COLOR_SWATCHES[0]!.value;

/** Resolve a tag's stored color to a usable hex, defaulting when null/empty. */
export function getTagColor(color: string | null | undefined): string {
  return color && color.trim() ? color : DEFAULT_TAG_COLOR;
}

/**
 * Inline style for a colored tag chip: a soft tinted background + matching
 * text, derived from the tag's color (8-digit hex alpha). No border.
 */
export function getTagBadgeStyle(color: string | null | undefined): CSSProperties {
  const c = getTagColor(color);
  return {
    backgroundColor: `${c}1f`, // ~12%
    color: c,
  };
}

/**
 * Pick a readable foreground (black/white) for a given hex background using
 * the standard luminance threshold.
 */
export function getTagContrastColor(color: string | null | undefined): string {
  const hex = getTagColor(color).replace("#", "");
  if (hex.length < 6) return "#ffffff";
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? "#1f2937" : "#ffffff";
}
