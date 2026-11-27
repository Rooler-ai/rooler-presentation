import type { SafetyTone } from "@/entities/safety";

/** A Safety tone, plus plain secondary text (denied / paid / not scored lines). */
export type BoardTextTone = SafetyTone | "secondary";

/** A line of board text with its colour role. Empty `text` = nothing to show. */
export interface BoardText {
  text: string;
  tone: BoardTextTone;
}

export const EMPTY_TEXT: BoardText = { text: "", tone: "secondary" };
