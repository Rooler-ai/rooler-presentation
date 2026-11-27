import type { EventLogRead } from "@/shared/api/generated/models";

import type { CandidateActivityTone, StepActivityEntry } from "../model/candidate-activity";
import { capitalize } from "@/shared/lib/format";

/** Green once the candidate is hired; every other record is neutral (Q7: colour by state). */
const TONE_BY_ACTION: Record<string, CandidateActivityTone> = { hired: "done" };

/** "stage_changed" → "Stage changed", for a record that came without its sentence. */
const humanize = (action: string) => {
  const words = action.replace(/[_.]+/g, " ").trim();
  return words ? capitalize(words) : "Updated";
};

/**
 * A candidate's event-log record (`GET /core/event-logs`: added, moved to a
 * stage, rejected, withdrew, restored, hired, photo / referrer updated) as a
 * Pipeline steps card of the Activity feed (13e in
 * docs/tasks/candidate-detail-redesign.md): the backend's sentence as the
 * title, its time — no body, no transcript. Who did it is a bare user id on
 * the record, so the card does not name them.
 */
export const eventLogToActivityEntry = (log: EventLogRead): StepActivityEntry => ({
  uuid: `event-log-${log.uuid}`,
  kind: "step",
  title: log.description?.trim() || humanize(log.action),
  meta: "",
  tags: [],
  occurred_at: log.created_at,
  text: "",
  tone: TONE_BY_ACTION[log.action] ?? "neutral",
});
