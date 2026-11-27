import type { HiringChangedSignal } from "@/shared/realtime/types";

import { BULK_HIRING_KIND } from "./case-signal";

/** What the backend sends after any candidate or pipeline-stage write (BAC-524 §7). */
export const BOARD_SIGNAL_ENTITY = "candidate_board";

/** Hiring entities that never show on the board: latest leads and tracked links. */
const OFF_BOARD_ENTITIES = new Set(["lead", "tracked_link"]);

/**
 * Whether a `hiring.changed` signal is news for the Candidates board: the
 * board's own `candidate_board.changed`, a bulk change, and every case-level
 * signal — a step, a check, a CDL read or the case row move `progress`,
 * `blockers`, `cdl` or the column. Leads and tracked links aren't on it.
 */
export const signalTouchesBoard = (signal: HiringChangedSignal): boolean =>
  signal.kind === BULK_HIRING_KIND || !OFF_BOARD_ENTITIES.has(signal.entity);
