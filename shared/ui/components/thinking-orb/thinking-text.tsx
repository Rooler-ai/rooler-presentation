/**
 * The label beside a thinking orb, animated like the orb library's own demo
 * (sites/orbs `.t-shimmer`, thinking-orbs, MIT): the text sits at ~45% ink and
 * a narrow full-ink band sweeps across it, linearly, every 2s
 * (`animate-thinking-text`, keyframes in `app/globals.css`). Unlike the
 * ai-elements `Shimmer` (a light glint over grey text) the band is the text's
 * own colour, so the word reads as being written in place. Ink comes from the
 * `label` token, so it follows the light / dark theme; the band stops for
 * people who ask for reduced motion (`motion-reduce:`), leaving the dim label.
 */
import type { CSSProperties } from "react";

import { cn } from "@/shared/lib/cn";

/** Upstream's band: transparent, then the ink at 50%, over a 400%-wide image. */
const BAND_STYLE: CSSProperties = {
  backgroundImage:
    "linear-gradient(90deg, transparent 0%, transparent 40%, var(--color-label) 50%, transparent 60%, transparent 100%)",
  backgroundSize: "400% 100%",
  backgroundRepeat: "no-repeat",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  WebkitTextFillColor: "transparent",
  color: "transparent",
};

export function ThinkingText({ children, className }: { children: string; className?: string }) {
  return (
    <span className={cn("relative inline-block text-label/45", className)}>
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 animate-thinking-text motion-reduce:hidden"
        style={BAND_STYLE}
      >
        {children}
      </span>
    </span>
  );
}
