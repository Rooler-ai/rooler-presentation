import type {
  AppHrHiringSchemasCasesActivityRead as ActivityRead,
  ConversationTurnRead,
  EventLogRead,
  InboundMessageRead,
  StepRead,
  TaskRead,
  VoiceCallRead,
} from "@/shared/api/generated/models";
import { formatDate, capitalize } from "@/shared/lib/format";

import type {
  ActivityAttachment,
  ActivityTranscriptTurn,
  CallActivityEntry,
  CandidateActivityEntry,
  CandidateActivityTag,
  CandidateActivityTone,
  MessageActivityEntry,
  StepActivityEntry,
  TaskActivityEntry,
} from "../model/candidate-activity";
import { AI_CALL_FINISHED_KIND, aiCallFinishedDetail } from "./ai-call";
import { eventLogToActivityEntry } from "./event-log-activity";

/*
 * The Activity feed, assembled on the client (8f in
 * docs/tasks/candidate-detail-redesign.md). `ActivityRead` carries no category
 * (B9), so the kind decides where an audit row goes:
 *
 *   message.*  → Conversations (an email / text matched to the case)
 *   task.*     → never shown: with `task:read` the Tasks API is the task
 *                source (it has the labels, assignees, due date and
 *                `is_overdue` the card needs) and the `task.created` /
 *                `completed` / `reopened` rows would repeat it; without it
 *                the tab shows no tasks at all (nor their filter)
 *   anything else → Pipeline steps (steps, screening, PEV, consents, case …)
 *
 * Calls come from `GET /voice/calls` (owner = the candidate), tasks from
 * `GET /tasks` (related owner = the case), the texts and email replies that
 * came in from `GET /hr/hiring/inbound/messages` (case = this one), and the
 * old candidate lifecycle
 * (added, moved to a stage, rejected, withdrew, restored, hired …) from the
 * candidate's event log (`GET /core/event-logs`) as Pipeline steps cards.
 *
 * Event log vs audit — one happening, one card. The old candidate routes write
 * the event log and, for two happenings only, an audit row as well: creating
 * a candidate records `candidate_applied` and `hiring_case.created`; hiring
 * records `hired` and `hiring_case.hired`. Everything else lives in one of the
 * two. So the audit row wins: an event-log record is left out when a loaded
 * audit row of its paired kind exists (`EVENT_LOG_AUDIT_TWIN`). A candidate
 * from before the hiring pipeline has no such audit row and keeps its
 * event-log card. (The `hiring_case.created` row is the oldest audit row,
 * reached last by "Load more"; until then the cutoff in `mergeActivityFeed`
 * holds the equally old event-log record back, so it never shows twice.)
 *
 * Inbound list vs audit — one message, one card. Each incoming text / email
 * is a row of the inbound list and, once it is matched (on arrival, or when
 * someone attaches it), a `message.received` audit row whose subject is that
 * message (`subject_type` "hiring_message", `subject_uuid` = the message's
 * uuid). The inbound row wins — it has the subject, body and attachments; the
 * audit row only a one-line summary. So an audit row about a message is left
 * out when that message's card is in the feed (`dropInboundAuditTwins`). The
 * check runs after the "Load more" cutoff: a message whose card waits behind
 * the cutoff keeps its audit row, so it never vanishes.
 */

/** Event-log actions that the same request also records as an audit row of this kind. */
export const EVENT_LOG_AUDIT_TWIN: Readonly<Record<string, string>> = {
  candidate_applied: "hiring_case.created",
  hired: "hiring_case.hired",
};

/** Audit kinds of an employer's PEV answer — their cards offer "Open PEV". */
const PEV_ANSWER_KINDS = new Set(["pev_request.responded", "pev_request.statement_received"]);

/** Audit rows about the case's tasks — never cards of their own (see the top). */
export const isTaskActivityKind = (kind: string) => kind.startsWith("task.");

/** An audit row about an email / text the case got (`message.received`, …). */
export const isMessageActivityKind = (kind: string) => kind.startsWith("message.");

const DONE_KINDS = new Set(["hiring_case.hired", "driver.activated"]);
const DONE_SUFFIXES = [".completed", ".signed", ".approved", ".responded", ".employer_verified"];
const ATTENTION_SUFFIXES = [
  ".overdue",
  ".needs_review",
  ".failed",
  ".stuck",
  ".no_response",
  ".declined",
  ".disputed",
  ".needs_outcome",
];

/**
 * The glyph's colour by state (Q7): green once something finished, orange
 * when it needs someone (overdue, failed, stuck, an adverse action), primary
 * otherwise.
 */
export const activityKindTone = (kind: string): CandidateActivityTone => {
  if (DONE_KINDS.has(kind) || DONE_SUFFIXES.some((suffix) => kind.endsWith(suffix))) return "done";
  if (kind.startsWith("adverse_action.") || ATTENTION_SUFFIXES.some((s) => kind.endsWith(s)))
    return "attention";
  return "neutral";
};

/** "hiring_step.needs_review" → "Hiring step needs review" — the title when a row has no summary. */
export const humanizeActivityKind = (kind: string): string => {
  const words = kind.replace(/[._]+/g, " ").trim();
  return words ? capitalize(words) : "Activity";
};

/** Who did it, as the tertiary line names them: a teammate, the assistant, the driver… */
export const activityActorName = (
  row: Pick<ActivityRead, "actor_type" | "actor" | "actor_label">,
) => {
  switch (row.actor_type) {
    case "user":
      return row.actor?.full_name ?? row.actor_label ?? "a teammate";
    case "ai":
      return "the assistant";
    case "automation":
      return "an automation";
    case "system":
      return "the system";
    case "driver":
      return row.actor_label ?? "the driver";
    case "vendor":
      return row.actor_label ?? "the vendor";
    case "insurer":
      return row.actor_label ?? "the insurer";
    default:
      return row.actor_label ?? row.actor_type;
  }
};

/** Every step of the case's tree by uuid — a step row's tag names its step. */
export const indexStepLabels = (steps: readonly StepRead[] | undefined): Map<string, string> => {
  const labels = new Map<string, string>();
  const walk = (list: readonly StepRead[]) => {
    for (const step of list) {
      labels.set(step.uuid, step.label);
      if (step.children?.length) walk(step.children);
    }
  };
  walk(steps ?? []);
  return labels;
};

/** One audit row → a pipeline-step card, or a conversation card for a `message.*` row. */
export const activityRowToEntry = (
  row: ActivityRead,
  stepLabels: ReadonlyMap<string, string>,
): MessageActivityEntry | StepActivityEntry => {
  const actor = activityActorName(row);
  const base = {
    uuid: row.uuid,
    title: row.summary?.trim() || humanizeActivityKind(row.kind),
    occurred_at: row.created_at,
    text: row.reason?.trim() ?? "",
    tone: activityKindTone(row.kind),
  };

  if (isMessageActivityKind(row.kind)) {
    return {
      ...base,
      kind: "message",
      meta:
        row.kind === "message.received" ? `Incoming message · from ${actor}` : `Sent by ${actor}`,
      tags: [],
      attachments: [],
    };
  }

  const stepLabel =
    row.subject_type === "case_step" && row.subject_uuid ? stepLabels.get(row.subject_uuid) : null;
  const aiCall = row.kind === AI_CALL_FINISHED_KIND ? aiCallFinishedDetail(row.after) : null;
  return {
    ...base,
    kind: "step",
    meta: `Recorded by ${actor}`,
    tags: stepLabel ? [{ label: stepLabel }] : [],
    ...(PEV_ANSWER_KINDS.has(row.kind) ? { opens_pev: true } : {}),
    ...(aiCall ? { ai_call: aiCall } : {}),
  };
};

/** "Created by Rachel Kim" / "the assistant" / "the system" (a blocker, a PEV trigger…). */
const taskCreator = (task: TaskRead) =>
  task.created_by?.full_name ?? (task.ai_generated ? "the assistant" : "the system");

/** "Mike Torres · was due Oct 16, 2026" / "is due …" / "Done …" (Figma 5526:78416). */
export const taskDueLine = (task: TaskRead): string | null => {
  const parts: string[] = [];
  const assignees = (task.assignees ?? []).map((person) => person.full_name).filter(Boolean);
  if (assignees.length) parts.push(assignees.join(", "));
  if (task.completed_at) parts.push(`Done ${formatDate(task.completed_at)}`);
  else if (task.due_date)
    parts.push(`${task.is_overdue ? "was due" : "is due"} ${formatDate(task.due_date)}`);
  return parts.length ? parts.join(" · ") : null;
};

/** A case task → a task card: the Overdue pill first, then its labels. */
export const taskToEntry = (task: TaskRead): TaskActivityEntry => {
  const done = task.status === "done" || Boolean(task.completed_at);
  const tags: CandidateActivityTag[] = (task.labels ?? []).map((label) => ({ label }));
  if (task.is_overdue && !done) tags.unshift({ label: "Overdue", tone: "danger" });
  return {
    uuid: `task:${task.uuid}`,
    kind: "task",
    title: `Task created: ${task.title}`,
    meta: `Created by ${taskCreator(task)}`,
    tags,
    occurred_at: task.created_at,
    text: task.description?.trim() ?? "",
    due_line: taskDueLine(task),
    tone: done ? "done" : task.is_overdue ? "attention" : "neutral",
  };
};

/**
 * An email's attachments as the inbound list gives them — Nylas references,
 * free-form dicts (`filename`, `size`, `content_type`, `attachment_id`); one
 * without a file name is left out.
 */
export const toActivityAttachments = (
  items: InboundMessageRead["attachments"],
): ActivityAttachment[] =>
  (items ?? []).flatMap((item) => {
    const filename = typeof item.filename === "string" ? item.filename.trim() : "";
    if (!filename) return [];
    const size = typeof item.size === "number" && Number.isFinite(item.size) ? item.size : null;
    return [{ filename, size }];
  });

/**
 * A text / email reply that came in on the case → a conversation card: the
 * email's subject (or who it is from) as the title, the channel and sender
 * under it, the body as the text; null without a time (nothing to place it by).
 */
export const inboundMessageToEntry = (message: InboundMessageRead): MessageActivityEntry | null => {
  if (!message.received_at) return null;
  const email = message.channel === "email";
  const sender = message.from_address?.trim() || "an unknown sender";
  return {
    uuid: `inbound:${message.uuid}`,
    kind: "message",
    title: (email && message.subject?.trim()) || `${email ? "Email" : "Text"} from ${sender}`,
    meta: `Incoming ${email ? "email" : "text"} · from ${sender}`,
    tags: [],
    occurred_at: message.received_at,
    text: message.body.trim(),
    attachments: toActivityAttachments(message.attachments),
    tone: "neutral",
  };
};

const CALL_STATUS_TAG: Partial<Record<VoiceCallRead["status"], CandidateActivityTag>> = {
  queued: { label: "Queued" },
  ringing: { label: "Ringing" },
  in_progress: { label: "In progress" },
  failed: { label: "Failed", tone: "danger" },
};

/** An AI call → a call card; null when it never got a time (nothing to place it by). */
export const callToEntry = (call: VoiceCallRead): CallActivityEntry | null => {
  const occurredAt = call.started_at ?? call.created_at;
  if (!occurredAt) return null;
  const outgoing = call.direction !== "inbound";
  const counterpart =
    call.owner?.name ?? (outgoing ? call.to_number : call.from_number) ?? "the candidate";
  const tags: CandidateActivityTag[] = [];
  const statusTag = CALL_STATUS_TAG[call.status];
  if (statusTag) tags.push(statusTag);
  if (call.ended_reason?.toLowerCase().includes("voicemail")) tags.push({ label: "Voicemail" });
  return {
    uuid: `call:${call.uuid}`,
    kind: "call",
    call_uuid: call.uuid,
    title: outgoing ? `Call to ${counterpart}` : `Call from ${counterpart}`,
    direction: outgoing ? "outgoing" : "incoming",
    duration_seconds: call.duration_seconds ?? null,
    has_transcript: call.status === "in_progress" || Boolean(call.duration_seconds),
    live: call.status === "in_progress",
    tags,
    occurred_at: occurredAt,
    text: call.summary?.trim() ?? "",
    tone: call.status === "failed" ? "attention" : "neutral",
  };
};

/** The spoken lines of a call — tool and system turns left out; the caller's side named. */
export const toTranscriptTurns = (
  turns: readonly ConversationTurnRead[],
  candidateName: string,
): ActivityTranscriptTurn[] => {
  const firstName = candidateName.trim().split(/\s+/)[0] || "Candidate";
  return [...turns]
    .sort((a, b) => a.seq - b.seq)
    .filter((turn) => (turn.role === "assistant" || turn.role === "user") && turn.text?.trim())
    .map((turn) => ({
      speaker: turn.role === "assistant" ? "Assistant" : firstName,
      text: turn.text!.trim(),
    }));
};

export interface ActivityFeedSources {
  /** The audit rows loaded so far (pages in order, newest first). */
  rows: readonly ActivityRead[];
  /** More audit rows wait behind "Load more". */
  hasMoreRows: boolean;
  /** The case's tasks — empty without `task:read`, and then no task shows at all. */
  tasks: readonly TaskRead[];
  calls: readonly VoiceCallRead[];
  /** The texts and email replies that came in on the case, all of them. */
  inboundMessages?: readonly InboundMessageRead[];
  /** The candidate's event-log records (`event_log:read`), all of them. */
  eventLogs?: readonly EventLogRead[];
  steps?: readonly StepRead[];
}

/** The loaded audit rows already record this event-log happening (`EVENT_LOG_AUDIT_TWIN`). */
export const hasAuditTwin = (log: EventLogRead, rows: readonly ActivityRead[]) => {
  const twin = EVENT_LOG_AUDIT_TWIN[log.action];
  return twin !== undefined && rows.some((row) => row.kind === twin);
};

const time = (entry: CandidateActivityEntry) => new Date(entry.occurred_at).getTime() || 0;

/** The audit row is about an incoming text / email (its subject is the message). */
const isInboundMessageRow = (row: ActivityRead) =>
  isMessageActivityKind(row.kind) && row.subject_type === "hiring_message" && !!row.subject_uuid;

/**
 * The audit rows minus those about a message whose inbound-list card is in the
 * feed (`shownMessageUuids`) — the card says more (see the top).
 */
export const dropInboundAuditTwins = (
  rows: readonly ActivityRead[],
  shownMessageUuids: ReadonlySet<string>,
) => rows.filter((row) => !(isInboundMessageRow(row) && shownMessageUuids.has(row.subject_uuid!)));

/**
 * The five sources merged, newest first. Tasks, calls, inbound messages and
 * event-log records arrive whole while the audit rows are paged, so while
 * older rows wait behind "Load more" whatever is older than the oldest loaded
 * row waits with them — otherwise it would sit above rows that happened
 * before it. `task.*` audit rows never show, an event-log record with an
 * audit twin among the loaded rows is left out, and so is an audit row about
 * a message whose inbound card is shown (see the top).
 */
export const mergeActivityFeed = ({
  rows,
  hasMoreRows,
  tasks,
  calls,
  inboundMessages = [],
  eventLogs = [],
  steps,
}: ActivityFeedSources): CandidateActivityEntry[] => {
  const oldestRow = rows.length ? Math.min(...rows.map((row) => Date.parse(row.created_at))) : NaN;
  const cutoff = hasMoreRows && Number.isFinite(oldestRow) ? oldestRow : -Infinity;
  const loaded = <T extends CandidateActivityEntry>(entry: T | null): entry is T =>
    entry !== null && time(entry) >= cutoff;

  const messages = inboundMessages
    .map((message) => ({ uuid: message.uuid, entry: inboundMessageToEntry(message) }))
    .filter((item): item is { uuid: string; entry: MessageActivityEntry } => loaded(item.entry));
  const shownMessageUuids = new Set(messages.map((item) => item.uuid));

  const stepLabels = indexStepLabels(steps);
  const rowEntries = dropInboundAuditTwins(rows, shownMessageUuids)
    .filter((row) => !isTaskActivityKind(row.kind))
    .map((row) => activityRowToEntry(row, stepLabels));
  const others: CandidateActivityEntry[] = [
    ...tasks.filter((task) => !task.parent_task_uuid).map(taskToEntry),
    ...calls.map(callToEntry).filter((entry): entry is CallActivityEntry => entry !== null),
    ...eventLogs.filter((log) => !hasAuditTwin(log, rows)).map(eventLogToActivityEntry),
  ].filter(loaded);

  return [...rowEntries, ...messages.map((item) => item.entry), ...others].sort(
    (a, b) => time(b) - time(a),
  );
};
