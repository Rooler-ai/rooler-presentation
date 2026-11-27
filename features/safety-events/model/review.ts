import { z } from "zod";

import type { SafetyTone } from "@/entities/safety";
import type {
  CoachingRead,
  ReviewRequestAction,
  SafetyEventDetail,
  SafetyEventRowReviewStatus,
} from "@/shared/api/generated/models";

import { formatEventDay } from "../lib/event-format";
import { capitalize } from "@/shared/lib/format";

/** Rooler's review status (handoff 10 "Review status"). */
export type SafetyEventReviewStatus = SafetyEventRowReviewStatus;

/**
 * The status chip's colour per handoff 10: purple needs review, amber needs
 * coaching, green coached (acknowledged or not), grey dismissed. The label is
 * always the server's `status_label`.
 */
export const REVIEW_STATUS_TONE: Record<SafetyEventReviewStatus, SafetyTone> = {
  needs_review: "attention",
  coachable: "warning",
  coached: "success",
  acknowledged: "success",
  dismissed: "neutral",
};

export const reviewStatusTone = (status: string): SafetyTone =>
  REVIEW_STATUS_TONE[status as SafetyEventReviewStatus] ?? "neutral";

/** The buttons each status offers (handoff 10 "Next actions"). */
export const NEXT_REVIEW_ACTIONS: Record<SafetyEventReviewStatus, readonly ReviewRequestAction[]> =
  {
    needs_review: ["coachable", "dismissed"],
    coachable: ["coached", "dismissed"],
    coached: ["reopen"],
    acknowledged: ["reopen"],
    dismissed: ["reopen"],
  };

export const nextReviewActions = (status: string): readonly ReviewRequestAction[] =>
  NEXT_REVIEW_ACTIONS[status as SafetyEventReviewStatus] ?? [];

export const REVIEW_ACTION_BUTTON_LABEL: Record<ReviewRequestAction, string> = {
  coachable: "Needs coaching",
  coached: "Coached",
  dismissed: "Dismiss",
  reopen: "Reopen",
};

export const COACHING_METHOD_OPTIONS = [
  { value: "in_person", label: "In person" },
  { value: "call", label: "Call" },
  { value: "telegram", label: "Telegram" },
  { value: "video_lesson", label: "Video lesson" },
  { value: "other", label: "Other" },
] as const;

export const DISMISS_REASON_OPTIONS = [
  { value: "false_alert", label: "False alert" },
  { value: "other_driver", label: "Another driver caused it" },
  { value: "avoiding_crash", label: "Avoiding a crash" },
  { value: "other", label: "Other" },
] as const;

export type CoachingMethod = (typeof COACHING_METHOD_OPTIONS)[number]["value"];
export type DismissReason = (typeof DISMISS_REASON_OPTIONS)[number]["value"];

const METHOD_VALUES = COACHING_METHOD_OPTIONS.map((o) => o.value) as [
  CoachingMethod,
  ...CoachingMethod[],
];
const REASON_VALUES = DISMISS_REASON_OPTIONS.map((o) => o.value) as [
  DismissReason,
  ...DismissReason[],
];

/** The backend's own wording for these 422s (handoff 10 "Review body"). */
export const COACHED_NOTE_MESSAGE = "Add a short note. The driver sees it in the app.";
export const DISMISS_REASON_MESSAGE = "Choose a reason.";

/** "Coached": a method and a note of 10+ characters, which goes to the driver. */
export const coachedFormSchema = z.object({
  method: z.enum(METHOD_VALUES, { error: "Choose how you coached." }),
  note: z.string().trim().min(10, COACHED_NOTE_MESSAGE),
});
export type CoachedFormValues = z.infer<typeof coachedFormSchema>;

/** "Dismiss": a reason, and an internal note the driver never sees. */
export const dismissFormSchema = z.object({
  reason: z.enum(REASON_VALUES, { error: DISMISS_REASON_MESSAGE }),
  note: z.string().trim(),
});
export type DismissFormValues = z.infer<typeof dismissFormSchema>;

const METHOD_LABEL: Record<string, string> = Object.fromEntries(
  COACHING_METHOD_OPTIONS.map((o) => [o.value, o.label]),
);
const REASON_LABEL: Record<string, string> = Object.fromEntries(
  DISMISS_REASON_OPTIONS.map((o) => [o.value, o.label]),
);

export const coachingMethodLabel = (method: string | null | undefined): string | null =>
  method ? (METHOD_LABEL[method] ?? method) : null;

export const dismissReasonLabel = (reason: string | null | undefined): string | null =>
  reason ? (REASON_LABEL[reason] ?? reason) : null;

/** History row titles (`SafetyEventReviewRead.action`), including the call rows. */
const HISTORY_ACTION_LABEL: Record<string, string> = {
  coachable: "Marked needs coaching",
  coached: "Coached",
  dismissed: "Dismissed",
  reopen: "Reopened",
  acknowledged: "Driver acknowledged",
  acknowledge: "Driver acknowledged",
  assign_driver: "Driver assigned",
  call_requested: "Call requested",
  call_scheduled: "Call booked",
  call_declined: "Call declined",
  call_no_answer: "No answer to the call request",
  call_cancelled: "Call cancelled",
};

/** A history row's title; an action this table doesn't know reads as a sentence. */
export const reviewHistoryLabel = (action: string): string => {
  const known = HISTORY_ACTION_LABEL[action];
  if (known) return known;
  const words = action.replace(/_/g, " ").trim();
  return words ? capitalize(words) : action;
};

/** The driver tab's period switch (handoff 10: 30 days / 90 days / 12 months). */
export const EVENT_PERIOD_OPTIONS = [
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "12m", label: "12 months" },
] as const;
export type EventPeriod = (typeof EVENT_PERIOD_OPTIONS)[number]["value"];
export const DEFAULT_EVENT_PERIOD: EventPeriod = "90d";

/** History rows newest first, whatever order they arrive in (ties keep their order). */
export const newestFirst = <T extends { created_at: string }>(rows: readonly T[]): T[] =>
  rows
    .map((row, index) => ({ row, index, at: Date.parse(row.created_at) }))
    .sort((a, b) => (b.at || 0) - (a.at || 0) || a.index - b.index)
    .map(({ row }) => row);

/** The coaching block of the event dialog (handoff 10 `SafetyEventRow.coaching`). */
export interface CoachingSummary {
  /** "Coach: Dana Ruiz · due Nov 3", "Coaching done Nov 5", … */
  text: string;
  /** `overdue` reads in red. */
  overdue: boolean;
  /** "Marked by Mike Torres on Oct 28"; null without a marker. */
  marked: string | null;
}

export const coachingSummary = (
  coaching: CoachingRead | null | undefined,
  timeZone?: string | null,
  now: Date = new Date(),
): CoachingSummary | null => {
  if (!coaching) return null;
  const day = (value: string | null | undefined) => formatEventDay(value, timeZone, now);
  const markedBy = coaching.marked_by?.full_name;
  const marked = markedBy
    ? coaching.marked_at
      ? `Marked by ${markedBy} on ${day(coaching.marked_at)}`
      : `Marked by ${markedBy}`
    : null;

  if (!coaching.assignment_uuid) {
    return { text: "Give it to a driver to assign the coaching", overdue: false, marked };
  }
  if (coaching.status === "passed") {
    return {
      text: coaching.completed_at ? `Coaching done ${day(coaching.completed_at)}` : "Coaching done",
      overdue: false,
      marked,
    };
  }
  if (coaching.status === "excused") {
    return { text: "Closed without coaching", overdue: false, marked };
  }
  const coach = coaching.assignee?.full_name;
  const overdue = Boolean(coaching.overdue && coaching.due_on);
  const due = coaching.due_on
    ? overdue
      ? `Overdue since ${day(coaching.due_on)}`
      : `due ${day(coaching.due_on)}`
    : null;
  const text = [coach ? `Coach: ${coach}` : "Coach not set", due].filter(Boolean).join(" · ");
  return { text, overdue, marked };
};

/** The toast after "Needs coaching", read from the returned detail. */
export const coachableToastMessage = (
  detail: Pick<SafetyEventDetail, "coaching">,
  now: Date = new Date(),
): string => {
  const coaching = detail.coaching;
  if (!coaching?.assignment_uuid) {
    return "Marked needs coaching. Give it to a driver to assign the coaching.";
  }
  const coach = coaching.assignee?.full_name;
  const due = coaching.due_on ? formatEventDay(coaching.due_on, null, now) : null;
  if (coach && due) return `Coaching assigned to ${coach}, due ${due}.`;
  if (coach) return `Coaching assigned to ${coach}.`;
  return "Marked needs coaching.";
};
