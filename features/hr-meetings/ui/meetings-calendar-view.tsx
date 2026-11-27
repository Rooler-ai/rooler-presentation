"use client";

import { useCallback, useMemo, useState } from "react";
import { endOfMonth, format, startOfMonth } from "date-fns";
import { Plus } from "lucide-react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { EventCalendar, type CalendarEvent } from "@/shared/ui/event-calendar";

import { useInterviewsCalendarQuery } from "../hooks/use-interviews-calendar-query";
import { interviewsToCalendarEvents } from "../lib/interviews-to-calendar-events";
import { InterviewDetailDialog } from "./interview-detail-dialog";
import { InterviewCreateDialog } from "./interview-create-dialog";

/** Inclusive yyyy-MM-dd bounds of the month containing `date`. */
function getMonthRange(date: Date) {
  return {
    start: format(startOfMonth(date), "yyyy-MM-dd"),
    end: format(endOfMonth(date), "yyyy-MM-dd"),
  };
}

/**
 * HR Meetings calendar. Renders the shared {@link EventCalendar} in read-only
 * mode over the company-wide interview feed — one event per interview placed at
 * its `scheduled_at`, coloured by status. The feed is scoped to the displayed
 * month and re-fetched whenever the user navigates.
 *
 * Clicking an event opens the {@link InterviewDetailDialog} with the full
 * meeting briefing and an inline edit form.
 */
export function MeetingsCalendarView() {
  const [range, setRange] = useState(() => getMonthRange(new Date()));
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  // Day to pre-select in the new-meeting form; null = no pre-fill (toolbar button).
  const [createDate, setCreateDate] = useState<Date | null>(null);
  const canCreate = useCan(PERMISSIONS.INTERVIEW_CREATE);

  // Re-scope the query to the visible month as the user navigates. EventCalendar
  // stays mounted so its month position is preserved across refetches.
  const handleCurrentDateChange = useCallback((date: Date) => {
    const next = getMonthRange(date);
    setRange((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
  }, []);

  const openCreate = useCallback((date: Date | null) => {
    setCreateDate(date);
    setCreateOpen(true);
  }, []);

  const { items } = useInterviewsCalendarQuery(range.start, range.end);

  const events = useMemo(() => interviewsToCalendarEvents(items), [items]);

  // Event id is the interview uuid; open the detail modal scoped to it.
  const handleEventSelect = useCallback((event: CalendarEvent) => {
    setSelectedUuid(event.id);
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-3 flex items-center justify-end">
        {canCreate ? (
          <Button type="button" size="sm" onClick={() => openCreate(null)}>
            <Plus className="mr-2 size-4" /> New meeting
          </Button>
        ) : null}
      </div>

      <EventCalendar
        events={events}
        readOnly
        onCurrentDateChange={handleCurrentDateChange}
        onEventSelect={handleEventSelect}
        onDayAdd={canCreate ? openCreate : undefined}
        agendaShowAllEvents
      />

      <InterviewDetailDialog
        interviewUuid={selectedUuid}
        onOpenChange={(open) => {
          if (!open) setSelectedUuid(null);
        }}
      />

      <InterviewCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        initialDate={createDate}
      />
    </div>
  );
}
