import type { CalendarEvent, EventColor } from "@/shared/ui/event-calendar";

import type { InterviewRead, InterviewStatus } from "@/shared/api/generated/models";

import { getInterviewTypeInfo, INTERVIEW_STATUS_CONFIG } from "../model/interview-config";

/**
 * Colour each meeting by its lifecycle status. Unknown statuses fall back to
 * `sky` so new backend buckets still render instead of breaking.
 */
const STATUS_COLOR: Record<string, EventColor> = {
  scheduled: "sky",
  completed: "emerald",
  cancelled: "rose",
  rescheduled: "amber",
  no_show: "orange",
};

function getStatusColor(status: InterviewStatus): EventColor {
  return STATUS_COLOR[status] ?? "sky";
}

/** Build the multi-line event description from candidate, type and status. */
function buildDescription(item: InterviewRead): string {
  const lines = [
    `Candidate: ${item.candidate?.full_name ?? "—"}`,
    `Type: ${getInterviewTypeInfo(item.interview_type).label}`,
    `Status: ${INTERVIEW_STATUS_CONFIG[item.status]?.label ?? item.status}`,
  ];
  if (item.location) lines.push(`Location: ${item.location}`);
  return lines.join("\n");
}

/**
 * Map one interview onto a timed calendar event placed at its `scheduled_at`,
 * running for `duration_minutes`.
 */
function toCalendarEvent(item: InterviewRead): CalendarEvent {
  const start = new Date(item.scheduled_at);
  const end = new Date(start.getTime() + (item.duration_minutes || 0) * 60_000);

  const candidateName = item.candidate?.full_name;
  const title = candidateName ? `${candidateName} — ${item.title}` : item.title;

  return {
    id: item.uuid,
    title,
    description: buildDescription(item),
    start,
    end,
    color: getStatusColor(item.status),
    location: item.location ?? item.meeting_link ?? undefined,
  };
}

/** Map the interview feed onto read-only EventCalendar events. */
export function interviewsToCalendarEvents(items: InterviewRead[]): CalendarEvent[] {
  return items.map(toCalendarEvent);
}
