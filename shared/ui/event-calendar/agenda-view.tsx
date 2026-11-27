"use client";

import { RiCalendarEventLine } from "@remixicon/react";
import { addDays, eachDayOfInterval, format, isToday, startOfDay } from "date-fns";
import { useMemo } from "react";

import { AgendaDaysToShow } from "./constants";
import { EventItem } from "./event-item";
import type { CalendarEvent } from "./types";
import { getAgendaEventsForDay } from "./utils";

interface AgendaViewProps {
  currentDate: Date;
  events: CalendarEvent[];
  onEventSelect: (event: CalendarEvent) => void;
  /**
   * Render every provided event instead of only the fixed
   * {@link AgendaDaysToShow}-day window from `currentDate`. Used by calendars
   * whose events are already scoped to a range upstream (e.g. the Compliance
   * month feed) so none are hidden.
   */
  showAllEvents?: boolean;
}

export function AgendaView({
  currentDate,
  events,
  onEventSelect,
  showAllEvents = false,
}: AgendaViewProps) {
  // By default, show a fixed forward window from `currentDate`. When
  // `showAllEvents` is set, span every day from the earliest to the latest
  // event so the whole upstream-scoped feed is visible.
  const days = useMemo(() => {
    if (showAllEvents) {
      let min: Date | null = null;
      let max: Date | null = null;
      for (const event of events) {
        const start = startOfDay(new Date(event.start));
        const end = startOfDay(new Date(event.end));
        if (min === null || start < min) min = start;
        if (max === null || end > max) max = end;
      }
      if (min === null || max === null) return [];
      return eachDayOfInterval({ start: min, end: max });
    }
    return Array.from({ length: AgendaDaysToShow }, (_, i) => addDays(new Date(currentDate), i));
  }, [currentDate, events, showAllEvents]);

  const handleEventClick = (event: CalendarEvent, e: React.MouseEvent) => {
    e.stopPropagation();
    onEventSelect(event);
  };

  // Check if there are any days with events
  const hasEvents = days.some((day) => getAgendaEventsForDay(events, day).length > 0);

  return (
    <div className="px-4">
      {!hasEvents ? (
        <div className="flex min-h-[70svh] flex-col items-center justify-center py-16 text-center">
          <RiCalendarEventLine className="mb-2 text-muted-foreground/50" size={32} />
          <h3 className="font-medium text-lg">No events found</h3>
          <p className="text-muted-foreground">
            There are no events scheduled for this time period.
          </p>
        </div>
      ) : (
        days.map((day) => {
          const dayEvents = getAgendaEventsForDay(events, day);

          if (dayEvents.length === 0) return null;

          return (
            <div className="relative my-12 border-line border-t" key={day.toString()}>
              <span
                className="-top-3 absolute left-0 flex h-6 items-center bg-surface pe-4 text-xs font-medium text-label-secondary data-today:text-primary"
                data-today={isToday(day) || undefined}
              >
                {format(day, "d MMM, EEEE")}
              </span>
              <div className="mt-6 space-y-2">
                {dayEvents.map((event) => (
                  <EventItem
                    event={event}
                    key={event.id}
                    onClick={(e) => handleEventClick(event, e)}
                    view="agenda"
                  />
                ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
