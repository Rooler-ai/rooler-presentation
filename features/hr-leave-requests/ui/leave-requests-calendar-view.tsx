"use client";

import { useMemo } from "react";

import { EventCalendar } from "@/shared/ui/event-calendar";

import { useLeaveRequestsCalendarQuery } from "../hooks/use-leave-requests-calendar-query";
import { leaveRequestsToCalendarEvents } from "../lib/leave-requests-to-calendar-events";

/**
 * Leave Requests Calendar view shown instead of the table body when the
 * "Calendar" toggle in Table Settings is on. Each leave request renders as an
 * all-day event spanning its start→end range on the shared {@link EventCalendar},
 * coloured by decision status. Read-only — clicks don't open the edit dialog.
 */
export function LeaveRequestsCalendarView() {
  const { items } = useLeaveRequestsCalendarQuery();

  const events = useMemo(() => leaveRequestsToCalendarEvents(items), [items]);

  return (
    <div className="mt-3 flex min-h-0 flex-1 flex-col">
      <EventCalendar events={events} readOnly agendaShowAllEvents />
    </div>
  );
}
