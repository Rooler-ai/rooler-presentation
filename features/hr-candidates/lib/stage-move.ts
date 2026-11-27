import { HiringStage, hiringStageIndex } from "@/entities/hr-pipeline";

/**
 * What a stage change asks for (`POST /hr/candidates/{uuid}/move`, BAC-539):
 * - `none` — the same stage, or one this board doesn't know;
 * - `locked` — out of Hired: a hire is final (the backend answers 409 "This
 *   person is already hired"), so it is refused before any dialog;
 * - `hire` — onto Hired, which only Move to Active does (the backend answers
 *   409 "Use Move to Active to hire");
 * - `back` — an earlier stage: the backend wants a reason (422 without one);
 * - `forward` — a later stage: sent as is, and refused with 409 naming the
 *   steps still open.
 */
export type StageMoveKind = "none" | "locked" | "hire" | "back" | "forward";

/** The backend's floor for a move-back reason ("Say why the case moves back a stage"). */
export const MOVE_BACK_REASON_MIN_LENGTH = 3;

export function stageMoveKind(from: string | null | undefined, to: string): StageMoveKind {
  const target = hiringStageIndex(to);
  if (target < 0 || from === to) return "none";
  if (from === HiringStage.hired) return "locked";
  if (to === HiringStage.hired) return "hire";
  const current = hiringStageIndex(from);
  // An unknown current stage: let the backend judge the move.
  if (current < 0) return "forward";
  return target < current ? "back" : "forward";
}
