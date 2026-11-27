import type { EventColor } from "../model/types";

/**
 * An event's accent on the week view (Figma 4984:78894) — the 2px top/left
 * rule, the load-number chip and the tint fading in from the card's left edge.
 * Set as `--event-accent` so one class drives all three. The hues are the
 * design tokens; rose and cyan (event types with no Figma colour yet) take the
 * Tailwind shade the event form's colour swatches show, so a card matches the
 * swatch it was given.
 */
const EVENT_ACCENT: Record<EventColor, string> = {
  blue: "[--event-accent:var(--color-accent-blue)]",
  indigo: "[--event-accent:var(--color-accent-blue)]",
  emerald: "[--event-accent:var(--color-accent-green)]",
  yellow: "[--event-accent:var(--color-accent-yellow)]",
  orange: "[--event-accent:var(--color-accent-orange)]",
  violet: "[--event-accent:var(--color-accent-violet)]",
  red: "[--event-accent:var(--color-accent-red)]",
  rose: "[--event-accent:var(--color-rose-400)]",
  cyan: "[--event-accent:var(--color-cyan-400)]",
};

/** Class setting `--event-accent` for an event colour; unknown / missing → blue. */
export function eventAccentClass(color?: EventColor | string): string {
  return EVENT_ACCENT[color as EventColor] ?? EVENT_ACCENT.blue;
}
