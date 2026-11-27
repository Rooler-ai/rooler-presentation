import type {
  AICallRead,
  CandidateBlockerRead,
  CandidateCdlRead,
  CandidateListRead,
} from "@/shared/api/generated/models";
import { capitalize, parseServerDateTime } from "@/shared/lib/format";

/**
 * The Candidates board's lines from the hiring-case fields of a list row
 * (BAC-524, docs/tasks/api-changes-candidates-board-2026-11-13.md). Pure, so
 * the table cells and the kanban card read the same text.
 */

/** A blocker as one line: its title, then its detail ("License number and state are missing. Needed to run the MVR"). */
export const blockerLine = (blocker: Pick<CandidateBlockerRead, "title" | "detail">): string => {
  const title = blocker.title.trim();
  const detail = blocker.detail?.trim();
  if (!detail) return title;
  return /[.!?…]$/.test(title) ? `${title} ${detail}` : `${title}. ${detail}`;
};

/**
 * The Next step line: the first blocker — the backend orders them overdue
 * first, then longest waiting — or, with none, the first open required step.
 */
export const nextActionOf = (
  row: Pick<CandidateListRead, "blockers" | "next_step">,
): string | null => {
  const first = row.blockers?.[0];
  if (first) return blockerLine(first);
  return row.next_step?.trim() || null;
};

/** The card's "Your move" box: the first blocker the company's own team has to act on. */
export const yourMoveOf = (
  blockers: readonly CandidateBlockerRead[] | undefined,
): string | null => {
  const mine = blockers?.find((blocker) => blocker.owner === "you");
  return mine ? blockerLine(mine) : null;
};

const YEARS_BUCKET_LABEL: Record<string, string> = {
  under_1: "<1 yr",
  "1_2": "1–2 yrs",
  "3_5": "3–5 yrs",
  "5_plus": "5+ yrs",
};

const yearsLabel = (cdl: CandidateCdlRead): string | null => {
  if (cdl.years != null) {
    if (cdl.years < 1) return "<1 yr";
    return `${cdl.years} ${cdl.years === 1 ? "yr" : "yrs"}`;
  }
  return cdl.years_bucket ? (YEARS_BUCKET_LABEL[cdl.years_bucket] ?? null) : null;
};

/**
 * "CDL-A · TX · 7 yrs · H N" — class · state · years · endorsements, whatever
 * is known (a Quick apply answer gives the years as a range, "5+ yrs"); "No
 * CDL" for a driver without one; null when nothing is known ("No CDL details yet").
 */
export const cdlSummaryOf = (cdl: CandidateCdlRead | null | undefined): string | null => {
  if (!cdl) return null;
  if (cdl.class === "none") return "No CDL";
  const parts = [
    cdl.class ? `CDL-${cdl.class}` : null,
    cdl.state?.trim() || null,
    yearsLabel(cdl),
    cdl.endorsements?.length ? cdl.endorsements.join(" ") : null,
  ].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(" · ") : null;
};

/** How the latest AI call ended, in the card's words (the backend's `outcome_label` is the fallback). */
const AI_CALL_OUTCOME_LABEL: Record<string, string> = {
  good_fit: "Qualified",
  not_interested: "Not interested",
  reached: "Reached",
  callback: "Callback requested",
  voicemail: "Voicemail left",
  no_answer: "No answer",
  failed: "Call failed",
  stopped: "Asked to stop",
};

/** A status with no outcome of its own yet. */
const AI_CALL_STATUS_LABEL: Record<string, string> = {
  exhausted: "No answer",
  stopped: "Asked to stop",
  cancelled: "Cancelled",
};

/** An outcome this build doesn't know yet, readable: "callback_requested" → "Callback requested". */
const readableOutcome = (outcome: string): string => {
  const words = outcome.replace(/_/g, " ").trim();
  return capitalize(words);
};

const timeOfDay = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const dayAndTime = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** "2:30 PM" today, "Nov 25, 2:30 PM" on another day, in the reader's time. */
export const aiCallTimeOf = (
  value: string | null | undefined,
  now: Date = new Date(),
): string | null => {
  const date = parseServerDateTime(value);
  if (!date) return null;
  return date.toDateString() === now.toDateString()
    ? timeOfDay.format(date)
    : dayAndTime.format(date);
};

/** How the AI call stands, without the purpose: "Scheduled · 2:30 PM", "Qualified · 4 min", "No answer". */
export const aiCallStateOf = (
  call: Pick<
    AICallRead,
    "status" | "outcome" | "outcome_label" | "duration_seconds" | "next_attempt_at" | "callback_at"
  >,
  now: Date = new Date(),
): string => {
  if (call.status === "scheduled") {
    const at = aiCallTimeOf(call.callback_at ?? call.next_attempt_at, now);
    const word = call.callback_at ? "Callback" : "Scheduled";
    return at ? `${word} · ${at}` : word;
  }
  if (call.status === "calling") return "Calling now";
  const outcome = call.outcome;
  const label = outcome
    ? (AI_CALL_OUTCOME_LABEL[outcome] ?? call.outcome_label ?? readableOutcome(outcome))
    : (AI_CALL_STATUS_LABEL[call.status] ?? readableOutcome(call.status));
  const seconds = call.duration_seconds;
  const minutes = seconds != null && seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : null;
  return minutes ? `${label} · ${minutes} min` : label;
};

/**
 * The card's "AI call" line: the call that is scheduled or in progress, else
 * the latest one (FRONTEND-306). A call that isn't the screening call names
 * what it was about first: "Unfinished application · No answer".
 */
export const aiCallSummaryOf = (
  call: AICallRead | null | undefined,
  now: Date = new Date(),
): string | null => {
  if (!call) return null;
  const state = aiCallStateOf(call, now);
  return call.purpose === "screen" || !call.purpose_label
    ? state
    : `${call.purpose_label} · ${state}`;
};
