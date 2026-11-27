/**
 * The Safety boards' colour roles (design specs §0: danger / warning / success /
 * info / attention, plus neutral and the quiet `muted` — closed stages, "Not
 * reviewed", denied/paid lines), each as full token class literals so Tailwind
 * sees them. Accent actions use `primary`, not a tone.
 */
export type SafetyTone =
  "neutral" | "muted" | "danger" | "warning" | "success" | "info" | "attention";

export const SAFETY_TONE_CLASSES: Record<
  SafetyTone,
  {
    /** Coloured text (a big figure, a status word). */
    text: string;
    /** Solid fill (an 8px dot, a bar). */
    dot: string;
    /** Tinted pill: background + text. */
    pill: string;
    /** Tinted border of a card or box in this role. */
    border: string;
  }
> = {
  neutral: {
    text: "text-label",
    dot: "bg-label-tertiary",
    pill: "bg-surface-tertiary text-label",
    border: "border-line",
  },
  muted: {
    text: "text-label-secondary",
    dot: "bg-label-tertiary",
    pill: "bg-surface-tertiary text-label-secondary",
    border: "border-line",
  },
  danger: {
    text: "text-accent-red",
    dot: "bg-accent-red",
    pill: "bg-accent-red/10 text-accent-red",
    border: "border-accent-red/40",
  },
  warning: {
    text: "text-accent-orange",
    dot: "bg-accent-orange",
    pill: "bg-accent-orange/10 text-accent-orange",
    border: "border-accent-orange/40",
  },
  success: {
    text: "text-accent-green",
    dot: "bg-accent-green",
    pill: "bg-accent-green/10 text-accent-green",
    border: "border-accent-green/40",
  },
  info: {
    text: "text-accent-blue",
    dot: "bg-accent-blue",
    pill: "bg-accent-blue/10 text-accent-blue",
    border: "border-accent-blue/40",
  },
  attention: {
    text: "text-accent-violet",
    dot: "bg-accent-violet",
    pill: "bg-accent-violet/10 text-accent-violet",
    border: "border-accent-violet/40",
  },
};

/**
 * The same roles as a CSS colour, for a `StatusBadge` / `TableStatusDot` (they
 * take a colour, not a class) — a grid cell's status dot in a tone.
 */
export const SAFETY_TONE_DOT_COLOR: Record<SafetyTone, string> = {
  neutral: "var(--label-tertiary)",
  muted: "var(--label-tertiary)",
  danger: "var(--accent-red)",
  warning: "var(--accent-orange)",
  success: "var(--accent-green)",
  info: "var(--accent-blue)",
  attention: "var(--accent-violet)",
};
