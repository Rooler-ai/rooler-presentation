import type { SopDraft } from "@/entities/sop/api/draft-requests"; // Deep: the barrel pulls the UI into vitest graphs.

import { isStoppingProblem, type DraftProblem } from "./draft-problem";

/**
 * One editing session of a draft: the edit lock, the revision the next save
 * sends as `base_revision`, and the autosave's state. Pure — the hook
 * (`useDraftSession`) runs the requests and feeds their answers in here.
 */
export interface DraftSessionState {
  /** `taking` — asking for the lock; `held` — editing; `locked` — someone else edits; `failed` — couldn't ask. */
  lock: "taking" | "held" | "locked" | "failed";
  /** The draft the editor opens with: the lock's answer. */
  draft: SopDraft | null;
  /** Bumped on every (re)load — the editor's `key`, so a reload opens the fresh text. */
  loadId: number;
  /** The last revision the server answered; the next save's `base_revision`. */
  revision: number;
  /** When the server last stored the draft (ISO). */
  savedAt: string | null;
  /** Saved anything in this session — the draft now differs from what it was on open. */
  savedThisSession: boolean;
  /** Edits not yet sent. */
  dirty: boolean;
  /** A save is in flight. */
  saving: boolean;
  /** The last refusal, until the next save starts (or the lock is taken again). */
  problem: DraftProblem | null;
}

export type DraftSessionEvent =
  | { type: "takeStarted" }
  | { type: "taken"; draft: SopDraft }
  | { type: "takeRefused"; problem: DraftProblem }
  | { type: "renewed"; draft: SopDraft }
  | { type: "edited" }
  | { type: "unchanged" }
  | { type: "saveStarted" }
  | { type: "saved"; draft: SopDraft }
  | { type: "saveFailed"; problem: DraftProblem };

export const initialDraftSession: DraftSessionState = {
  lock: "taking",
  draft: null,
  loadId: 0,
  revision: 0,
  savedAt: null,
  savedThisSession: false,
  dirty: false,
  saving: false,
  problem: null,
};

const STALE_MESSAGE = "Someone else saved a newer draft. Reload to see it.";

export function draftSessionReducer(
  state: DraftSessionState,
  event: DraftSessionEvent,
): DraftSessionState {
  switch (event.type) {
    case "takeStarted":
      return { ...state, lock: state.lock === "held" ? "held" : "taking" };
    case "taken":
      return {
        ...state,
        lock: "held",
        draft: event.draft,
        loadId: state.loadId + 1,
        revision: event.draft.revision,
        savedAt: event.draft.updated_at ?? null,
        dirty: false,
        saving: false,
        problem: null,
      };
    case "takeRefused":
      if (event.problem.kind === "locked") {
        return { ...state, lock: "locked", saving: false, problem: event.problem };
      }
      if (state.lock === "held") {
        // A renewal that merely failed changes nothing: the next save or renewal tries again.
        return event.problem.kind === "failed" || event.problem.kind === "invalid"
          ? state
          : { ...state, problem: event.problem };
      }
      return { ...state, lock: "failed", problem: event.problem };
    case "renewed":
      // The lock had lapsed and someone saved in between: what is open is behind.
      if (event.draft.revision !== state.revision) {
        return { ...state, problem: { kind: "stale", message: STALE_MESSAGE } };
      }
      return state;
    case "edited":
      return { ...state, dirty: true };
    case "unchanged":
      // What is open is what the server holds: a refusal of other content no longer applies.
      return {
        ...state,
        dirty: false,
        problem: isStoppingProblem(state.problem) ? state.problem : null,
      };
    case "saveStarted":
      return { ...state, dirty: false, saving: true, problem: null };
    case "saved":
      return {
        ...state,
        saving: false,
        revision: event.draft.revision,
        savedAt: event.draft.updated_at ?? new Date().toISOString(),
        savedThisSession: true,
      };
    case "saveFailed":
      return {
        ...state,
        // The edits were not stored: they are still to send.
        dirty: true,
        saving: false,
        lock: event.problem.kind === "locked" ? "locked" : state.lock,
        problem: event.problem,
      };
    default:
      return state;
  }
}

/** Nothing more is saved: someone else edits, a newer draft exists, or the draft can't be edited. */
export const isSessionStopped = (state: DraftSessionState): boolean =>
  state.lock !== "held" || isStoppingProblem(state.problem);

/** The editor may be typed into. */
export const isSessionEditable = (state: DraftSessionState): boolean => !isSessionStopped(state);

/** What the editor's header says about saving. */
export type SaveIndicator =
  | { kind: "saving" }
  | { kind: "saved"; at: string }
  | { kind: "error"; message: string; retry: boolean }
  | { kind: "none" };

export function saveIndicatorOf(state: DraftSessionState): SaveIndicator {
  if (state.lock !== "held") return { kind: "none" };
  if (state.saving) return { kind: "saving" };
  if (state.problem) {
    return {
      kind: "error",
      message: state.problem.message,
      retry: state.problem.kind === "failed",
    };
  }
  if (state.dirty) return { kind: "saving" };
  return state.savedAt ? { kind: "saved", at: state.savedAt } : { kind: "none" };
}

/** Debounce after the last keystroke, and the longest a stream of edits waits. */
export const AUTOSAVE_DEBOUNCE_MS = 1500;
export const AUTOSAVE_MAX_WAIT_MS = 10_000;
/** The lock lasts 2 minutes; an idle editor takes it again after this long without a save. */
export const LOCK_RENEW_AFTER_MS = 60_000;
