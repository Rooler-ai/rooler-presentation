import type { CalendarEvent, EventColor } from "@/shared/ui/event-calendar";

import { LEAVE_PHASE_CONFIG, LEAVE_TYPE_LABELS } from "../model/type-config";
import { LeaveRequestStatus } from "../model/types";
import type { LeaveRequestRead } from "../model/types";
import { formatLeaveDate } from "./format";

/** Colour each leave event by its decision status. */
const STATUS_COLOR: Record<LeaveRequestStatus, EventColor> = {
  [LeaveRequestStatus.pending]: "amber",
  [LeaveRequestStatus.approved]: "emerald",
  [LeaveRequestStatus.rejected]: "rose",
  [LeaveRequestStatus.cancelled]: "violet",
};

function getColor(status: LeaveRequestStatus | null | undefined): EventColor {
  return (status && STATUS_COLOR[status]) || "amber";
}

function buildDescription(r: LeaveRequestRead): string {
  const lines = [
    `Type: ${LEAVE_TYPE_LABELS[r.leave_type]}`,
    `Days: ${r.days_count}`,
    r.requested_by?.full_name && `Requested by: ${r.requested_by.full_name}`,
    r.phase && `Phase: ${LEAVE_PHASE_CONFIG[r.phase]?.label ?? r.phase}`,
    r.returned_on && `Returned: ${formatLeaveDate(r.returned_on)}`,
    r.reason_hidden ? "Reason: Hidden" : r.reason?.trim() && `Reason: ${r.reason.trim()}`,
  ].filter(Boolean) as string[];
  return lines.join("\n");
}

/** Map one leave request onto an all-day event spanning its start→end range. */
function toCalendarEvent(r: LeaveRequestRead): CalendarEvent | null {
  if (!r.start_date || !r.end_date) return null;

  // Rejected requests are decisions that never happen — hide them on the calendar.
  if (r.status === LeaveRequestStatus.rejected) return null;

  // Dates are yyyy-MM-dd; parse as local midnight so they land on the intended
  // day regardless of timezone. `end` is inclusive in EventCalendar.
  const start = new Date(`${r.start_date}T00:00:00`);
  // An ended leave runs to the actual return.
  const end = new Date(`${r.returned_on ?? r.end_date}T00:00:00`);
  const driver = r.driver?.full_name?.trim() || "Driver";

  return {
    id: r.uuid,
    title: `${driver} — ${LEAVE_TYPE_LABELS[r.leave_type]}`,
    description: buildDescription(r),
    start,
    end,
    allDay: true,
    color: getColor(r.status),
  };
}

/** Map the leave-request list onto read-only EventCalendar events (by range). */
export function leaveRequestsToCalendarEvents(items: LeaveRequestRead[]): CalendarEvent[] {
  return items.map(toCalendarEvent).filter((e): e is CalendarEvent => e !== null);
}
