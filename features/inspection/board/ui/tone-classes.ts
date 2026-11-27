import { SAFETY_TONE_CLASSES, type SafetyTone } from "@/entities/safety";

import type { BoardTextTone } from "../lib/tone";

/** The text colour class for a board tone. */
export const boardTextClass = (tone: BoardTextTone | "label"): string =>
  tone === "secondary"
    ? "text-label-secondary"
    : tone === "label"
      ? "text-label"
      : SAFETY_TONE_CLASSES[tone].text;

/**
 * The label colour of an outline status pill (Figma "Status": white, neutral
 * border, 12px coloured text) for a board or a Safety tone — a neutral or
 * secondary word reads in the secondary grey, as the design's "FMCSA and report".
 */
export const boardOutlineClass = (tone: BoardTextTone | SafetyTone): string =>
  tone === "secondary" || tone === "neutral" || tone === "muted"
    ? "text-label-secondary"
    : SAFETY_TONE_CLASSES[tone].text;
