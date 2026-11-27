import { getApiErrorMessage } from "@/shared/lib/errors";
import { httpStatusOf } from "@/shared/lib/monitoring";

/**
 * Why a take / save / publish of the draft was refused, in the backend's own
 * sentence (backend handoff 20, "Editing: one editor at a time"):
 * - `locked` — 409 "Dana Ortiz is editing this draft. Try again when they're done.";
 * - `stale` — 409 "Someone else saved a newer draft. Reload to see it.";
 * - `stopped` — the draft can't be edited at all (a retired SOP, 403);
 * - `invalid` — 422 (a block Rooler doesn't keep, the wrong language) or another 409:
 *   said as sent, and the next edit tries again;
 * - `failed` — the network or the server: "Couldn't save" with a retry.
 * `locked`, `stale` and `stopped` stop autosaving.
 */
export type DraftProblem =
  | { kind: "locked"; message: string }
  | { kind: "stale"; message: string }
  | { kind: "stopped"; message: string }
  | { kind: "invalid"; message: string }
  | { kind: "failed"; message: string };

export type DraftProblemKind = DraftProblem["kind"];

const STOPPING: ReadonlySet<DraftProblemKind> = new Set(["locked", "stale", "stopped"]);

/** A problem after which nothing more is saved until the user acts (Try again / Reload). */
export const isStoppingProblem = (problem: DraftProblem | null | undefined): boolean =>
  Boolean(problem && STOPPING.has(problem.kind));

export function draftProblemOf(
  error: unknown,
  fallback = "Couldn't save the draft.",
): DraftProblem {
  const status = httpStatusOf(error);
  const message = getApiErrorMessage(error, fallback);
  if (status === 409) {
    if (/is editing this draft/i.test(message)) return { kind: "locked", message };
    if (/newer draft/i.test(message)) return { kind: "stale", message };
    if (/retired/i.test(message)) return { kind: "stopped", message };
    return { kind: "invalid", message };
  }
  if (status === 403) return { kind: "stopped", message };
  if (status === 422) return { kind: "invalid", message };
  // The network or the server: its text ("Network Error") says nothing to the user.
  return { kind: "failed", message: fallback };
}
