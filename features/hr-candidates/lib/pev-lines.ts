import type { PevAnswerRead, PevAttemptRead, PevRequestRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";

import { PEV_DA_QUESTIONS } from "./pev-record-answer.schema";

/**
 * The sentences an employer card of the PEV tab prints (Figma 5588:83568),
 * built from the request and its answer.
 */

/** "Feb 2024 – Sep 2026 · Company driver, CDL-A regional · Dallas, TX · subject to FMCSRs and DOT testing" */
export const pevJobLine = (request: PevRequestRead): string =>
  [
    request.employment_period,
    request.position_claimed,
    request.employer_city_state,
    request.needs_request === false && request.not_needed_reason
      ? request.not_needed_reason
      : request.dot_regulated
        ? "subject to FMCSRs and DOT testing"
        : null,
  ]
    .filter(Boolean)
    .join(" · ");

const injuries = (count: number | null | undefined) =>
  count == null
    ? null
    : count === 0
      ? "no injuries"
      : `${count} ${count === 1 ? "injury" : "injuries"}`;

/**
 * "1 · Mar 8, 2025, Fort Worth, TX, rear-ended while stopped, no injuries ·
 * Marcus listed it too" — the count, then each accident; "None" for none.
 */
export const pevAccidentsLine = (answer: PevAnswerRead, firstName: string): string | null => {
  const accidents = answer.accidents ?? [];
  const count = answer.accidents_reported ?? (accidents.length || null);
  if (count == null) return null;
  if (count === 0) return "None";
  const each = accidents.map((accident) => {
    const facts = [
      accident.occurred_on ? formatDate(accident.occurred_on) : null,
      accident.city,
      accident.state,
      accident.description,
      injuries(accident.injuries),
    ]
      .filter(Boolean)
      .join(", ");
    return accident.listed_by_driver ? `${facts} · ${firstName} listed it too` : facts;
  });
  return [String(count), ...each].join(" · ");
};

/** "Oct 12, 2026 · answered in 3 days" */
export const pevRequestSentLine = (request: PevRequestRead): string | null => {
  if (!request.sent_at) return null;
  const days = request.answer?.answered_in_days;
  return days == null
    ? formatDate(request.sent_at)
    : `${formatDate(request.sent_at)} · answered in ${days} ${days === 1 ? "day" : "days"}`;
};

/**
 * Who answered: what staff typed, or — for an answer on the employer's own
 * page — the responder's name and title ("Dana Ruiz, Safety manager").
 */
export const pevAnsweredByLine = (answer: PevAnswerRead): string | null => {
  if (answer.answered_by) return answer.answered_by;
  const responder = answer.responder ?? {};
  const who = [responder.name, responder.title]
    .filter((part): part is string => typeof part === "string" && part.trim() !== "")
    .join(", ");
  return who || null;
};

type DrugAlcoholAnswers = Partial<Record<(typeof PEV_DA_QUESTIONS)[number]["key"], unknown>> & {
  return_to_duty_completed?: unknown;
  restricted?: unknown;
  provided?: unknown;
};

/**
 * The answered card's "Drug and alcohol history": the Clearinghouse line the
 * backend writes for an FMCSA job (`da_line`); for a job under another DOT
 * agency, the 40.25 answers it recorded — "No violations", or each one found
 * and whether return-to-duty was completed. Without `drug_alcohol_result:read`
 * the backend sends only whether they were recorded (`restricted`).
 */
export const pevDrugAlcoholLine = (request: PevRequestRead): string | null => {
  if (request.da_line) return request.da_line;
  if (request.da_source !== "employer_40_25") return null;
  const da = (request.response?.drug_alcohol ?? null) as DrugAlcoholAnswers | null;
  if (!da) return "Not recorded";
  if (da.restricted)
    return da.provided
      ? "Recorded · only your drug and alcohol program contact can see it"
      : "Not recorded";
  const found = PEV_DA_QUESTIONS.filter(({ key }) => da[key] === true).map(({ label }) => label);
  if (found.length === 0) return "No violations";
  const rtd =
    da.return_to_duty_completed === true
      ? "return-to-duty completed"
      : da.return_to_duty_completed === false
        ? "return-to-duty not completed"
        : null;
  return [...found, rtd].filter(Boolean).join(" · ");
};

/** The backend's results (`PevAttemptBodyResult`) as its tries list words them. */
const RESULT_LABELS: Record<string, string> = {
  sent: "sent",
  delivered: "delivered, no reply",
  no_reply: "no reply",
  no_answer: "no answer",
  voicemail: "no answer, left a voicemail",
  answered: "answered",
  failed: "failed",
};

/**
 * The backend writes a scheduled call's slot in the employer's own zone
 * ("2026-10-21T10:00:00-05:00"), so its wall clock and day are read off the
 * string, not converted to the viewer's zone.
 */
const wallClock = (iso: string): string | null => {
  const match = /T(\d{2}):(\d{2})/.exec(iso);
  if (!match) return null;
  const hour = Number(match[1]);
  return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? "AM" : "PM"}`;
};

const offsetMinutes = (iso: string): number => {
  const match = /([+-])(\d{2}):(\d{2})$/.exec(iso);
  if (!match) return 0;
  return (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]));
};

/** "today" / "tomorrow" in the slot's own zone, else nothing — the row's date says the rest. */
const dayWord = (iso: string, now: Date): string | null => {
  const local = now.getTime() + offsetMinutes(iso) * 60_000;
  const day = iso.slice(0, 10);
  if (day === new Date(local).toISOString().slice(0, 10)) return "today";
  if (day === new Date(local + 86_400_000).toISOString().slice(0, 10)) return "tomorrow";
  return null;
};

/**
 * What a try did, for its row in the tries list (Figma 5602:83806): a
 * scheduled call says when, in the employer's time ("scheduled for 10:00 AM
 * tomorrow, their time"); any other try says how it went, what was noted, or
 * where it went — the backend's own order. Its `text` is the whole sentence
 * with the channel and the date, which the row lays out on its own.
 */
export const pevAttemptDetail = (attempt: PevAttemptRead, now: Date = new Date()): string => {
  const clock =
    attempt.scheduled && attempt.scheduled_for ? wallClock(attempt.scheduled_for) : null;
  if (clock && attempt.scheduled_for) {
    const day = dayWord(attempt.scheduled_for, now);
    return `scheduled for ${clock}${day ? ` ${day}` : ""}, their time`;
  }
  return (
    (attempt.result ? RESULT_LABELS[attempt.result] : undefined) ||
    attempt.note ||
    (attempt.to ? `sent to ${attempt.to}` : attempt.kind === "fax_due" ? "to send by hand" : "sent")
  );
};

/** The day a try's row shows: a scheduled call's own day, else when the try was made. */
export const pevAttemptDay = (attempt: PevAttemptRead): string | null =>
  attempt.scheduled && attempt.scheduled_for
    ? attempt.scheduled_for.slice(0, 10)
    : (attempt.at ?? null);

/**
 * What closing does (Figma 5602:84308): "Closing records your 3 tries in
 * Marcus’s investigation history file as a good-faith effort. You can still
 * add their answer if it arrives later."
 */
export const pevCloseExplainer = (triesMade: number, firstName: string | null | undefined) => {
  const tries = `${triesMade} ${triesMade === 1 ? "try" : "tries"}`;
  const whose = firstName?.trim() ? `${firstName.trim()}’s` : "the driver’s";
  return `Closing records your ${tries} in ${whose} investigation history file as a good-faith effort. You can still add their answer if it arrives later.`;
};
