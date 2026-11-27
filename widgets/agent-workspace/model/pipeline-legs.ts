import type { PipelineLeg } from "./pipeline-estimates";

/**
 * One colour per pipeline leg, used by BOTH the cost/latency bars and the
 * three summary cards — that shared palette is why the bars need no legend:
 * you learn orange = transcriber, blue = model, violet = voice from the cards
 * directly below them.
 *
 * Keeping it in one map is the point. It used to live twice (the strip's
 * `LEG_BAR` and the cards' `TONE_DOT`) and had drifted into two legs painted
 * the same colour — `--primary` and `--accent-blue` are both #1f7bd1 — which
 * is what made the bar read as one solid slab.
 */
export const LEG_COLOR: Record<
  PipelineLeg,
  { dot: string; bar: string; tint: string; text: string }
> = {
  transcriber: {
    dot: "bg-accent-orange",
    bar: "bg-accent-orange",
    tint: "bg-accent-orange/5 outline-accent-orange/40",
    text: "text-accent-orange",
  },
  model: {
    dot: "bg-accent-blue",
    bar: "bg-accent-blue",
    tint: "bg-accent-blue/5 outline-accent-blue/40",
    text: "text-accent-blue",
  },
  voice: {
    dot: "bg-accent-violet",
    bar: "bg-accent-violet",
    tint: "bg-accent-violet/5 outline-accent-violet/40",
    text: "text-accent-violet",
  },
  platform: {
    dot: "bg-accent-green",
    bar: "bg-accent-green",
    tint: "bg-accent-green/5 outline-accent-green/40",
    text: "text-accent-green",
  },
};

export const LEG_LABEL: Record<PipelineLeg, string> = {
  transcriber: "Transcriber",
  model: "Model",
  voice: "Voice",
  platform: "Platform",
};
