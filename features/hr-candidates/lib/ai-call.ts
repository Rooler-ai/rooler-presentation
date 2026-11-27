/*
 * The case's AI call on the candidate page and in its activity (FRONTEND-306):
 * the detail block's lines, the "Filled by AI call" markers and the
 * `hiring_case.ai_call_finished` audit row's payload. The card's one-line state
 * is `aiCallSummaryOf` in `board-fields.ts`.
 */

import type { AICallRead } from "@/shared/api/generated/models";
import { capitalize } from "@/shared/lib/format";

/** The audit kind of one finished AI call try — its `after` carries what was said. */
export const AI_CALL_FINISHED_KIND = "hiring_case.ai_call_finished";

/** "1 try" / "3 tries"; null before the first try (callbacks are not counted). */
export const aiCallTriesLabel = (attempts: number | null | undefined): string | null => {
  if (!attempts || attempts < 1) return null;
  return attempts === 1 ? "1 try" : `${attempts} tries`;
};

/** Trimmed text, or null when blank. */
const text = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
};

/** The case fields the call filled in (`filled_fields`), as a set to test a row against. */
export const aiFilledFields = (
  call: Pick<AICallRead, "filled_fields"> | null | undefined,
): ReadonlySet<string> => new Set(call?.filled_fields ?? []);

/** The answer keys the call's `answers` may hold, by the label the recruiter reads. */
export const AI_CALL_ANSWER_LABEL: Readonly<Record<string, string>> = {
  still_interested: "Still interested",
  cdl_class: "CDL class",
  years_driving: "Years driving",
  position_interest: "Position",
  endorsements: "Endorsements",
  home_zip: "Home ZIP",
  email: "Email",
  equipment: "Equipment",
  available_start: "Available to start",
  language: "Language",
};

/** "home_zip" → "Home zip" — a key the map doesn't know yet still reads. */
const humanizeKey = (key: string) => capitalize(key.replace(/_+/g, " ").trim());

/** An answer as a line of text: Yes / No, a list joined, a number as written; null when empty. */
export const formatAiCallAnswer = (value: unknown): string | null => {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : null;
  if (Array.isArray(value)) {
    const items = value.map(formatAiCallAnswer).filter((item): item is string => item !== null);
    return items.length ? items.join(", ") : null;
  }
  return text(value);
};

export interface AiCallAnswerLine {
  label: string;
  value: string;
}

/** `answers` → label / value lines in the map's order, then any key it doesn't know; empty ones left out. */
export const aiCallAnswerLines = (answers: unknown): AiCallAnswerLine[] => {
  if (typeof answers !== "object" || answers === null || Array.isArray(answers)) return [];
  const entries = Object.entries(answers as Record<string, unknown>);
  const order = Object.keys(AI_CALL_ANSWER_LABEL);
  const rank = (key: string) => {
    const index = order.indexOf(key);
    return index === -1 ? order.length : index;
  };
  return entries
    .sort(([a], [b]) => rank(a) - rank(b))
    .flatMap(([key, raw]) => {
      const value = formatAiCallAnswer(raw);
      return value ? [{ label: AI_CALL_ANSWER_LABEL[key] ?? humanizeKey(key), value }] : [];
    });
};

export interface AiCallRecruiterAnswer {
  /** The recruiter's question — null for a line without "question: answer". */
  question: string | null;
  answer: string;
}

/** `recruiter_answers` — one "question: answer" per line — split at each line's first colon. */
export const aiCallRecruiterAnswers = (value: unknown): AiCallRecruiterAnswer[] => {
  const raw = text(value);
  if (!raw) return [];
  return raw.split(/\r?\n/).flatMap((line): AiCallRecruiterAnswer[] => {
    const trimmed = line.trim();
    if (!trimmed) return [];
    const colon = trimmed.indexOf(":");
    if (colon <= 0) return [{ question: null, answer: trimmed }];
    const question = trimmed.slice(0, colon).trim();
    const answer = trimmed.slice(colon + 1).trim();
    return answer ? [{ question, answer }] : [{ question: null, answer: trimmed }];
  });
};

/** What one finished try said — the `hiring_case.ai_call_finished` row's `after`. */
export interface AiCallFinishedDetail {
  summary: string | null;
  answers: AiCallAnswerLine[];
  recruiterAnswers: AiCallRecruiterAnswer[];
  /** What the AI flagged for the recruiter — shown as warnings. */
  notes: string[];
  /** The call behind the try — its recording. */
  voiceCallUuid: string | null;
}

/**
 * The audit row's `after` → the entry's extras; null when it holds nothing to
 * show (no summary, answers, notes or call).
 */
export const aiCallFinishedDetail = (after: unknown): AiCallFinishedDetail | null => {
  if (typeof after !== "object" || after === null || Array.isArray(after)) return null;
  const payload = after as Record<string, unknown>;
  const notes = Array.isArray(payload.notes)
    ? payload.notes.map(text).filter((note): note is string => note !== null)
    : [];
  const detail: AiCallFinishedDetail = {
    summary: text(payload.summary),
    answers: aiCallAnswerLines(payload.answers),
    recruiterAnswers: aiCallRecruiterAnswers(payload.recruiter_answers),
    notes,
    voiceCallUuid: text(payload.voice_call_uuid),
  };
  const empty =
    !detail.summary &&
    detail.answers.length === 0 &&
    detail.recruiterAnswers.length === 0 &&
    detail.notes.length === 0 &&
    !detail.voiceCallUuid;
  return empty ? null : detail;
};
