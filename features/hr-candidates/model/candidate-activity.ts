/**
 * The Activity tab's feed (Figma 5469:91851): everything that happened on the
 * candidate's hiring case, newest first. Assembled on the client from four
 * sources (`lib/activity-feed.ts`): the case's audit rows
 * (`GET /hr/hiring-cases/{case}/activity`), the candidate's event log
 * (`GET /core/event-logs` — the lifecycle the old candidate routes record),
 * the AI calls owned by the candidate (`GET /voice/calls`), the texts and
 * email replies that came in on the case (`GET /hr/hiring/inbound/messages`)
 * and the case's tasks (`GET /tasks`).
 */

import type { AiCallFinishedDetail } from "../lib/ai-call";

/** What an entry is — picks its glyph and the filter it falls under. */
export type CandidateActivityKind = "call" | "message" | "task" | "step";

/** The filter chips above the feed (the frame's TapBar). */
export type CandidateActivityCategory = "conversations" | "pipeline_steps" | "tasks";

export const ACTIVITY_CATEGORY_BY_KIND: Record<CandidateActivityKind, CandidateActivityCategory> = {
  call: "conversations",
  message: "conversations",
  task: "tasks",
  step: "pipeline_steps",
};

/**
 * The glyph's colour — by the entry's state, not its kind (Q7): primary while
 * nothing is wrong, green once done, orange when it needs someone.
 */
export type CandidateActivityTone = "neutral" | "done" | "attention";

/** A header-band pill — a label, or a red state such as "Overdue". */
export interface CandidateActivityTag {
  label: string;
  tone?: "neutral" | "danger";
}

interface CandidateActivityEntryBase {
  uuid: string;
  kind: CandidateActivityKind;
  /** "Call to Andre Lewis", "CDL verification: overridden". */
  title: string;
  tags: CandidateActivityTag[];
  /** ISO datetime — the header's "Today, 11:40 AM" pill. */
  occurred_at: string;
  /** The body's paragraph — empty when the source has none. */
  text: string;
  tone: CandidateActivityTone;
}

/** One line of a call's transcript — who spoke and what they said. */
export interface ActivityTranscriptTurn {
  /** "Assistant", or the candidate's first name. */
  speaker: string;
  text: string;
}

/** An AI call on the candidate (Figma 5526:78077); its transcript is read when opened. */
export interface CallActivityEntry extends CandidateActivityEntryBase {
  kind: "call";
  call_uuid: string;
  direction: "outgoing" | "incoming";
  duration_seconds: number | null;
  /** False while nothing was said (queued, no answer) — no "Show transcript" then. */
  has_transcript: boolean;
  /** Still in flight — the open transcript keeps reading new turns. */
  live: boolean;
}

/** A file an incoming email carried — named only: Rooler keeps no copy to open. */
export interface ActivityAttachment {
  filename: string;
  /** Bytes — null when the provider did not say. */
  size: number | null;
}

/**
 * An email / text on the case — Figma 5526:78265. An inbound-list message
 * carries its subject, body and attachments; a `message.*` audit row only its
 * summary.
 */
export interface MessageActivityEntry extends CandidateActivityEntryBase {
  kind: "message";
  /** "Incoming email · from dispatch@pinecrest.com". */
  meta: string;
  attachments: ActivityAttachment[];
}

/** A task opened on the case (Figma 5526:78209) — `tags` carry Overdue and its labels. */
export interface TaskActivityEntry extends CandidateActivityEntryBase {
  kind: "task";
  /** "Created by the assistant". */
  meta: string;
  /** "Mike Torres · was due Oct 16" — null when it has neither. */
  due_line: string | null;
}

/** A pipeline record (Figma 5526:78240) — one audit row of the case, or an event-log record. */
export interface StepActivityEntry extends CandidateActivityEntryBase {
  kind: "step";
  /** "Recorded by Mike Torres" — empty for an event-log record (it names no one). */
  meta: string;
  /** An employer's PEV answer — the card offers "Open PEV" (Figma 5526:78321). */
  opens_pev?: boolean;
  /** A finished AI call try (`hiring_case.ai_call_finished`) — what was said, from the row's `after`. */
  ai_call?: AiCallFinishedDetail;
}

export type CandidateActivityEntry =
  CallActivityEntry | MessageActivityEntry | TaskActivityEntry | StepActivityEntry;
